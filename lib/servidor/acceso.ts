import { and, asc, desc, eq, gt, isNull, or } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

import type { LocalId } from "@/lib/tipos/basicos";
import * as esquema from "./esquema";

const { acciones, instantaneas, perfiles } = esquema;

/**
 * La ÚNICA capa del servidor que lee y escribe acciones (D2). Todo lo que
 * decide qué ve y qué puede escribir cada usuario está acá, y los tests de
 * `acceso.test.ts` lo prueban contra Postgres con dos encargados.
 */

type Base = PgDatabase<PgQueryResultHKT, typeof esquema>;

/** El dueño ve todo; un encargado es el número de su local. */
export type Rol = "dueno" | LocalId;

declare const marca: unique symbol;

/**
 * Quién hace el pedido. Opaco: solo `contextoDe` lo arma, así que ninguna
 * función de abajo puede recibir un rol que no haya salido de `perfiles`.
 */
export type Contexto = {
  readonly usuarioId: string;
  readonly rol: Rol;
  readonly [marca]: true;
};

/** Lo que manda el equipo. El autor no viaja: sale del contexto. */
export type ComandoEntrante = {
  id: string;
  tipo: string;
  datos: unknown;
  hora: Date;
  local: LocalId | null;
};

export type Veredicto = { aceptada: boolean; motivo: string | null };

export class AccesoDenegado extends Error {
  constructor(motivo: string) {
    super(motivo);
    this.name = "AccesoDenegado";
  }
}

/** Un encargado toca su local y lo compartido (local null); el dueño, todo. */
function puedeTocar(ctx: Contexto, local: number | null) {
  return ctx.rol === "dueno" || local === null || local === ctx.rol;
}

export function accesoA(db: Base) {
  return {
    async contextoDe(sesion: { user: { id: string } } | null): Promise<Contexto | null> {
      if (!sesion) return null;
      const [perfil] = await db
        .select({ rol: perfiles.rol, local: perfiles.local })
        .from(perfiles)
        .where(eq(perfiles.usuarioId, sesion.user.id));
      if (!perfil) return null;

      const rol: Rol =
        perfil.rol === "dueno" ? "dueno" : (perfil.local as LocalId);
      return { usuarioId: sesion.user.id, rol } as Contexto;
    },

    /**
     * Guarda un comando. Idempotente por `id`: si ya estaba, devuelve la fila
     * que existe y no inserta nada (el equipo reenvía al volver internet, S4).
     */
    async guardarAccion(
      ctx: Contexto,
      comando: ComandoEntrante,
      veredicto: Veredicto = { aceptada: true, motivo: null },
    ) {
      if (!puedeTocar(ctx, comando.local)) {
        throw new AccesoDenegado(`No puede escribir acciones del local ${comando.local}.`);
      }

      const [nueva] = await db
        .insert(acciones)
        .values({
          id: comando.id,
          tipo: comando.tipo,
          datos: comando.datos,
          hora: comando.hora,
          local: comando.local,
          usuarioId: ctx.usuarioId,
          aceptada: veredicto.aceptada,
          motivo: veredicto.motivo,
        })
        .onConflictDoNothing({ target: acciones.id })
        .returning();
      if (nueva) return nueva;

      const [existente] = await db.select().from(acciones).where(eq(acciones.id, comando.id));
      // Un id repetido de otro local no confirma ni devuelve nada ajeno.
      if (!puedeTocar(ctx, existente.local)) {
        throw new AccesoDenegado(`No puede escribir acciones del local ${existente.local}.`);
      }
      return existente;
    },

    /** Lo posterior a `seq`, en orden. Un encargado nunca recibe el otro local. */
    async accionesDesde(ctx: Contexto, seq: number) {
      const visible =
        ctx.rol === "dueno"
          ? undefined
          : or(eq(acciones.local, ctx.rol), isNull(acciones.local));
      return db
        .select()
        .from(acciones)
        .where(and(gt(acciones.seq, seq), visible))
        .orderBy(asc(acciones.seq));
    },

    /**
     * El `Estado` completo, de los dos locales. Es solo para el servidor:
     * antes de mandárselo a un encargado hay que recortarlo (T3).
     */
    async ultimaInstantanea(): Promise<{ seq: number; estado: unknown } | null> {
      const [ultima] = await db
        .select({ seq: instantaneas.seq, estado: instantaneas.estado })
        .from(instantaneas)
        .orderBy(desc(instantaneas.seq))
        .limit(1);
      return ultima ?? null;
    },

    async guardarInstantanea(seq: number, estado: unknown) {
      await db
        .insert(instantaneas)
        .values({ seq, estado })
        .onConflictDoNothing({ target: instantaneas.seq });
    },
  };
}
