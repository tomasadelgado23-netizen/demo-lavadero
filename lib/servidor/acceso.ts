import { and, asc, desc, eq, gt, inArray, isNull, max, or } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

import { veTodo } from "@/lib/acceso";
import type { Rol } from "@/lib/tipos";
import type { LocalId } from "@/lib/tipos/basicos";
import * as esquema from "./esquema";

const { acciones, instantaneas, perfiles } = esquema;

/**
 * La ÚNICA capa del servidor que lee y escribe acciones (D2). Todo lo que
 * decide qué ve y qué puede escribir cada usuario está acá, y los tests de
 * `acceso.test.ts` lo prueban contra Postgres con dos encargados.
 */

export type Base = PgDatabase<PgQueryResultHKT, typeof esquema>;

export type { Rol };

/** El rol de una fila de `perfiles`: el encargado es el número de su local. */
export const rolDePerfil = (perfil: Pick<typeof perfiles.$inferSelect, "rol" | "local">): Rol =>
  perfil.rol === "encargado" ? (perfil.local as LocalId) : perfil.rol;

declare const marca: unique symbol;

/**
 * Quién hace el pedido. Opaco: solo `contextoDe` lo arma, así que ninguna
 * función de abajo puede recibir un rol que no haya salido de `perfiles`.
 */
export type Contexto = {
  readonly usuarioId: string;
  readonly rol: Rol;
  /** Lo arma solo `contextoDelSistema`: el cierre de las 21 (S5), nunca un equipo. */
  readonly sistema?: true;
  readonly [marca]: true;
};

/**
 * A nombre de quién quedan las acciones del sistema. Es una fila de `user` sin
 * clave ni perfil: no puede entrar ni recibe nada por `/api/estado`.
 */
export const USUARIO_SISTEMA = "sistema";

/** Lo que manda el equipo. El autor no viaja: sale del contexto. */
export type ComandoEntrante = {
  id: string;
  tipo: string;
  datos: unknown;
  hora: Date;
  local: LocalId | null;
};

export type Veredicto = { aceptada: boolean; motivo: string | null };

/** Hay sesión de Better Auth pero el usuario no tiene perfil (ni rol ni local): 403, no «Entrar». */
export const SIN_PERFIL = "sin_perfil";
export type SinPerfil = typeof SIN_PERFIL;

export class AccesoDenegado extends Error {
  constructor(motivo: string) {
    super(motivo);
    this.name = "AccesoDenegado";
  }
}

/** Un encargado toca su local y lo compartido (local null); el dueño y el desarrollador, todo. */
function puedeTocar(ctx: Contexto, local: number | null) {
  return veTodo(ctx.rol) || local === null || local === ctx.rol;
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

      return { usuarioId: sesion.user.id, rol: rolDePerfil(perfil) } as Contexto;
    },

    /**
     * El contexto del servidor mismo, para el cierre de las 21. Ve todo como el
     * dueño, pero solo puede mandar lo del sistema (ver `autorizar`). Crea su
     * fila de `user` la primera vez (las acciones la necesitan).
     */
    async contextoDelSistema(): Promise<Contexto> {
      await db
        .insert(esquema.user)
        .values({ id: USUARIO_SISTEMA, name: "Sistema", email: "sistema@lavadero.invalid", emailVerified: false })
        .onConflictDoNothing();
      return { usuarioId: USUARIO_SISTEMA, rol: "dueno", sistema: true } as Contexto;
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

    /**
     * La acción con ese id, si ya se guardó (para no aplicar dos veces un
     * comando reenviado). Un id de otro local no se confirma ni se devuelve.
     */
    async accionPorId(ctx: Contexto, id: string) {
      const [existente] = await db.select().from(acciones).where(eq(acciones.id, id));
      if (existente && !puedeTocar(ctx, existente.local)) {
        throw new AccesoDenegado(`No puede escribir acciones del local ${existente.local}.`);
      }
      return existente ?? null;
    },

    /**
     * Las aceptadas después de `seq`, de los dos locales, para rearmar el
     * `Estado` desde la última instantánea. Solo para el servidor, como
     * `ultimaInstantanea`.
     */
    async aceptadasDesde(seq: number) {
      return db
        .select({ id: acciones.id, seq: acciones.seq, tipo: acciones.tipo, datos: acciones.datos, hora: acciones.hora, local: acciones.local, usuarioId: acciones.usuarioId })
        .from(acciones)
        .where(and(gt(acciones.seq, seq), eq(acciones.aceptada, true)))
        .orderBy(asc(acciones.seq));
    },

    /**
     * Las aceptadas con esos ids, en orden de seq: las `fallidas` de una
     * instantánea, para volver a probarlas. Solo para el servidor, como `aceptadasDesde`.
     */
    async aceptadasPorId(ids: string[]) {
      if (ids.length === 0) return [];
      return db
        .select({ id: acciones.id, seq: acciones.seq, tipo: acciones.tipo, datos: acciones.datos, hora: acciones.hora, local: acciones.local, usuarioId: acciones.usuarioId })
        .from(acciones)
        .where(and(inArray(acciones.id, ids), eq(acciones.aceptada, true)))
        .orderBy(asc(acciones.seq));
    },

    /**
     * El día (su inicio) del último cierre de las 21 aceptado, o `null` si
     * nunca se cerró uno. Solo para el servidor: de ahí sigue el cron.
     */
    async ultimoDiaCerrado(): Promise<number | null> {
      const [fila] = await db
        .select({ datos: acciones.datos })
        .from(acciones)
        .where(and(eq(acciones.tipo, "cerrarDia"), eq(acciones.aceptada, true)))
        .orderBy(desc(acciones.seq))
        .limit(1);
      const dia = (fila?.datos as { dia?: unknown } | undefined)?.dia;
      return typeof dia === "number" ? dia : null;
    },

    /** El seq de la última aceptada (0 si no hay): si no cambió, el equipo está al día. */
    async ultimoSeqAceptado(): Promise<number> {
      const [fila] = await db.select({ seq: max(acciones.seq) }).from(acciones).where(eq(acciones.aceptada, true));
      return Number(fila?.seq ?? 0);
    },

    /** Lo posterior a `seq`, en orden. Un encargado nunca recibe el otro local. */
    async accionesDesde(ctx: Contexto, seq: number) {
      const visible =
        veTodo(ctx.rol)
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
