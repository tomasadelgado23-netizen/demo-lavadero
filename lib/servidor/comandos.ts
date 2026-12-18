import { sql } from "drizzle-orm";

import { esTipoComando, intentar, type Comando } from "@/lib/comandos";
import { AVISO_LISTO_ORIGINAL, CATALOGO_INICIAL, DIAS_CERA, HORARIO_INICIAL, LUGARES_INICIAL, NEGOCIO, SEGUIMIENTO_INICIAL } from "@/lib/negocio";
import { proyeccion } from "@/lib/proyeccion";
import type { Base as BaseDelEquipo, Resultado } from "@/lib/sincronizacion/cola";
import { horaDePared } from "@/lib/sincronizacion/reloj";
import type { DatosLocal, Estado } from "@/lib/tipos";
import { AccesoDenegado, accesoA, type Base, type Contexto } from "./acceso";
import { formaValida } from "./forma";
import { autorizar, localQueToca } from "./permisos";

/*
 * El servidor de comandos (S1, S3, S4, D1, D2), sin HTTP: las rutas de
 * `app/api/` solo arman el contexto con la sesión y llaman a `atender…`.
 * El servidor es la verdad: aplica cada comando con la misma función que el
 * equipo, sobre su propio `Estado`, y guarda todos (también los rechazados,
 * así reenviarlos da la misma respuesta).
 */

/** Cada cuántas aceptadas se guarda una foto del `Estado`: rearmarlo nunca repite más que esas. */
export const CADA_INSTANTANEA = 50;
/** El candado de las escrituras: hay un solo negocio, así que es uno solo. */
const CANDADO = 7_150_001;

export const FORMA_INVALIDA = "El pedido no tiene la forma esperada.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lo mínimo para guardar un comando: id, tipo y hora. Lo demás se revisa por tipo. */
type Crudo = { id: string; tipo: string; datos: unknown; hora: number };

/**
 * El cuerpo de `POST /api/comandos`: `{ comandos: [...] }`. `null` si no se
 * puede ni guardar (sin id UUID, sin tipo o sin hora). El id es un UUID: así
 * nunca choca con el id de algo que ya está en el estado.
 */
export function leerLote(cuerpo: unknown): Crudo[] | null {
  const comandos = (cuerpo as { comandos?: unknown } | null)?.comandos;
  if (!Array.isArray(comandos)) return null;
  const crudos: Crudo[] = [];
  for (const c of comandos as Record<string, unknown>[]) {
    if (typeof c !== "object" || c === null) return null;
    const { id, tipo, datos, hora } = c;
    if (typeof id !== "string" || !UUID.test(id)) return null;
    if (typeof tipo !== "string" || tipo.length > 50) return null;
    if (typeof hora !== "number" || Number.isNaN(new Date(hora).getTime())) return null;
    crudos.push({ id, tipo, datos, hora });
  }
  return crudos;
}

const localInicial = (): DatosLocal => ({
  catalogo: CATALOGO_INICIAL,
  avisoListo: AVISO_LISTO_ORIGINAL,
  diasCera: DIAS_CERA,
  horario: HORARIO_INICIAL,
  lugares: LUGARES_INICIAL,
  seguimiento: SEGUIMIENTO_INICIAL,
  promos: [],
  contactos: [],
  chats: {},
  avisos: [],
});

/** El negocio antes de la primera acción: los ajustes de arranque y nada cargado. */
const estadoInicial = (): Estado => ({
  negocio: NEGOCIO,
  ahora: horaDePared(new Date()),
  secuencia: 0,
  clientes: [],
  lavados: [],
  gastos: [],
  arqueos: [],
  chatDueno: [],
  locales: { 1: localInicial(), 2: localInicial() },
});

type Acceso = ReturnType<typeof accesoA>;

/** El `Estado` completo: la última instantánea y las aceptadas después, aplicadas en orden. */
async function cargarEstado(acceso: Acceso) {
  const foto = await acceso.ultimaInstantanea();
  const despues = await acceso.aceptadasDesde(foto?.seq ?? 0);
  let estado = (foto?.estado as Estado | undefined) ?? estadoInicial();
  for (const a of despues) {
    const r = intentar(estado, { id: a.id, tipo: a.tipo, datos: a.datos, hora: a.hora.getTime(), local: a.local } as Comando);
    if (r.ok) estado = r.estado;
  }
  return { estado, seq: despues.at(-1)?.seq ?? foto?.seq ?? 0, sinFoto: despues.length };
}

type Veredicto = { ok: true; estado: Estado; comando: Comando } | { ok: false; motivo: string };

/** Si el comando entra: forma, permiso del rol y que se pueda aplicar ahora. */
function decidir(ctx: Contexto, estado: Estado, c: Crudo): Veredicto {
  if (!esTipoComando(c.tipo) || !formaValida(c.tipo, c.datos)) return { ok: false, motivo: FORMA_INVALIDA };
  const comando = { ...c, local: null } as Comando;
  const comandoConLocal = { ...comando, local: localQueToca(estado, comando) };
  const prohibido = autorizar(ctx.rol, estado, comandoConLocal);
  if (prohibido) return { ok: false, motivo: prohibido };
  try {
    const r = intentar(estado, comandoConLocal);
    return r.ok ? { ok: true, estado: r.estado, comando: comandoConLocal } : r;
  } catch {
    // Una forma válida que igual rompe una función: no entra, y el servidor sigue.
    return { ok: false, motivo: FORMA_INVALIDA };
  }
}

/**
 * Aplica un lote en el orden recibido, en una transacción con el candado del
 * negocio: dos equipos que mandan a la vez se ordenan y cada uno ve lo que
 * guardó el otro. Un id ya guardado devuelve su resultado sin aplicarse de
 * nuevo. Un id que es de otro local tira `AccesoDenegado` y no guarda nada.
 */
export async function procesarComandos(db: Base, ctx: Contexto, lote: Crudo[]): Promise<Resultado[]> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(${CANDADO})`);
    const acceso = accesoA(tx);
    let { estado, seq, sinFoto } = await cargarEstado(acceso);
    const resultados: Resultado[] = [];

    for (const c of lote) {
      const existente = await acceso.accionPorId(ctx, c.id);
      if (existente) {
        resultados.push({ id: existente.id, aceptada: existente.aceptada, motivo: existente.motivo, seq: existente.seq });
        continue;
      }
      const v = decidir(ctx, estado, c);
      // Lo rechazado queda en el local de quien lo mandó (el dueño: sin local); nunca en uno ajeno.
      const local = v.ok ? v.comando.local : ctx.rol === "dueno" ? null : ctx.rol;
      const fila = await acceso.guardarAccion(
        ctx,
        // Sin datos se guarda el JSON `null` (la columna no acepta NULL): queda tal cual llegó.
        { id: c.id, tipo: c.tipo, datos: c.datos ?? sql`'null'::jsonb`, hora: new Date(c.hora), local },
        v.ok ? { aceptada: true, motivo: null } : { aceptada: false, motivo: v.motivo },
      );
      if (v.ok) {
        estado = v.estado;
        seq = fila.seq;
        sinFoto += 1;
      }
      resultados.push({ id: fila.id, aceptada: fila.aceptada, motivo: fila.motivo, seq: fila.seq });
    }

    if (sinFoto >= CADA_INSTANTANEA) await acceso.guardarInstantanea(seq, estado);
    return resultados;
  });
}

/** Lo que ve ese rol, si cambió algo desde `desde`; `null` si está al día. */
export async function traerEstado(db: Base, ctx: Contexto, desde: number | null): Promise<BaseDelEquipo | null> {
  const acceso = accesoA(db);
  if (desde !== null && (await acceso.ultimoSeqAceptado()) <= desde) return null;
  const { estado, seq } = await cargarEstado(acceso);
  return { seq, rol: ctx.rol, estado: proyeccion(estado, ctx.rol) };
}

const error = (status: number, mensaje: string) => Response.json({ error: mensaje }, { status });

/** `POST /api/comandos`. 401 sin contexto, 400 si el lote no se puede leer, 403 si toca un id ajeno. */
export async function atenderComandos(db: Base, ctx: Contexto | null, cuerpo: unknown): Promise<Response> {
  if (!ctx) return error(401, "Hay que entrar.");
  const lote = leerLote(cuerpo);
  if (!lote) return error(400, "El pedido no tiene la forma esperada.");
  try {
    return Response.json({ resultados: await procesarComandos(db, ctx, lote) });
  } catch (e) {
    if (e instanceof AccesoDenegado) return error(403, e.message);
    throw e;
  }
}

/** `GET /api/estado?desde=<seq>`. 204 si no cambió nada. */
export async function atenderEstado(db: Base, ctx: Contexto | null, desde: string | null): Promise<Response> {
  if (!ctx) return error(401, "Hay que entrar.");
  if (desde !== null && !/^\d+$/.test(desde)) return error(400, "`desde` va con un número.");
  const r = await traerEstado(db, ctx, desde === null ? null : Number(desde));
  return r ? Response.json(r) : new Response(null, { status: 204 });
}
