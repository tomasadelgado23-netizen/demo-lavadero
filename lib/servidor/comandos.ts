import { sql } from "drizzle-orm";

import { esTipoComando, intentar, type Comando } from "@/lib/comandos";
import { AVISO_LISTO_ORIGINAL, CATALOGO_INICIAL, DIAS_CERA, HORARIO_INICIAL, LUGARES_INICIAL, NEGOCIO, SEGUIMIENTO_INICIAL } from "@/lib/negocio";
import { proyeccion } from "@/lib/proyeccion";
import { MAX_LOTE, type Base as BaseDelEquipo, type Resultado } from "@/lib/sincronizacion/cola";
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
/** Cuántos comandos entran en un `POST`: el equipo manda su cola de a tantos (y el candado dura poco). */
export { MAX_LOTE };
/** Los `datos` de un comando, en JSON, hasta tantos caracteres. Lo de la pantalla anda muy por debajo. */
export const MAX_DATOS = 16_000;
export const DATOS_GRANDES = "Los datos de este cambio son demasiado grandes.";
export const NO_SE_PUDO_GUARDAR = "No se pudo guardar este cambio.";
/** Las horas que se aceptan: un timestamp de Postgres más allá falla al guardar. */
const HORA_MIN = Date.UTC(2000, 0, 1);
const HORA_MAX = Date.UTC(2100, 0, 1);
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
    // Postgres no guarda el carácter nulo en un texto: con él, ni siquiera se podría guardar como rechazado.
    if (typeof tipo !== "string" || tipo.length > 50 || tipo.includes("\u0000")) return null;
    if (typeof hora !== "number" || !(hora >= HORA_MIN && hora < HORA_MAX)) return null;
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

/**
 * El negocio antes de la primera acción: nada cargado. Cada local arranca con
 * los servicios del dueño (sus ids fijos los usan la cera y el detailing) y el
 * dueño pone los precios en Ajustes; sin cuentas de transferencia.
 */
export const estadoInicial = (): Estado => ({
  negocio: NEGOCIO,
  ahora: horaDePared(new Date()),
  secuencia: 0,
  clientes: [],
  lavados: [],
  gastos: [],
  arqueos: [],
  // Las cuentas de transferencia las carga el dueño en Ajustes → Cuentas.
  cuentas: [],
  chatDueno: [],
  locales: { 1: localInicial(), 2: localInicial() },
});

type Acceso = ReturnType<typeof accesoA>;

/**
 * El `Estado` completo: la última instantánea y las aceptadas después, aplicadas en orden.
 * `fallidas`: aceptadas que ya no se pueden volver a aplicar (por ejemplo, un cambio de
 * reglas después de un deploy). No se esconden: se avisa fuerte y la instantánea no se
 * escribe, así siguen en `acciones` y no se pierden.
 */
async function cargarEstado(acceso: Acceso) {
  const foto = await acceso.ultimaInstantanea();
  const despues = await acceso.aceptadasDesde(foto?.seq ?? 0);
  let estado = (foto?.estado as Estado | undefined) ?? estadoInicial();
  const fallidas: string[] = [];
  for (const a of despues) {
    let motivo: string;
    try {
      const r = intentar(estado, { id: a.id, tipo: a.tipo, datos: a.datos, hora: a.hora.getTime(), local: a.local } as Comando);
      if (r.ok) {
        estado = r.estado;
        continue;
      }
      motivo = r.motivo;
    } catch (e) {
      motivo = e instanceof Error ? e.message : String(e);
    }
    fallidas.push(a.id);
    console.error(`[comandos] La acción aceptada ${a.id} (seq ${a.seq}, ${a.tipo}) ya no se puede volver a aplicar: ${motivo}`);
  }
  return { estado, seq: despues.at(-1)?.seq ?? foto?.seq ?? 0, sinFoto: despues.length, fallidas };
}

const JSON_NULL = () => sql`'null'::jsonb`;
const demasiadoGrande = (datos: unknown) => (JSON.stringify(datos) ?? "").length > MAX_DATOS;

type Veredicto = { ok: true; estado: Estado; comando: Comando } | { ok: false; motivo: string };

/** Si el comando entra: forma, permiso del rol y que se pueda aplicar ahora. */
function decidir(ctx: Contexto, estado: Estado, c: Crudo): Veredicto {
  if (demasiadoGrande(c.datos)) return { ok: false, motivo: DATOS_GRANDES };
  if (!esTipoComando(c.tipo) || !formaValida(c.tipo, c.datos)) return { ok: false, motivo: FORMA_INVALIDA };
  const comando = { ...c, local: null } as Comando;
  const comandoConLocal = { ...comando, local: localQueToca(estado, comando) };
  const prohibido = autorizar(ctx.sistema ? "sistema" : ctx.rol, estado, comandoConLocal);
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
 * Un comando que la base no puede guardar queda rechazado (sin sus datos) y
 * el lote sigue: solo una falla de la base misma tira (500).
 */
export async function procesarComandos(db: Base, ctx: Contexto, lote: Crudo[]): Promise<Resultado[]> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(${CANDADO})`);
    const acceso = accesoA(tx);
    const cargado = await cargarEstado(acceso);
    let { estado, seq, sinFoto } = cargado;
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
      // Sin datos se guarda el JSON `null` (la columna no acepta NULL). Los demasiado grandes, tampoco se guardan.
      const datos = v.ok || v.motivo !== DATOS_GRANDES ? (c.datos ?? JSON_NULL()) : JSON_NULL();
      const entrante = { id: c.id, tipo: c.tipo, datos, hora: new Date(c.hora), local };
      let fila;
      try {
        // En un savepoint: si la base no lo acepta, se deshace solo este y el lote sigue.
        fila = await tx.transaction((sp) => accesoA(sp).guardarAccion(ctx, entrante, v.ok ? { aceptada: true, motivo: null } : { aceptada: false, motivo: v.motivo }));
      } catch (e) {
        if (e instanceof AccesoDenegado) throw e;
        console.error(`[comandos] No se pudo guardar la acción ${c.id} (${c.tipo}); queda rechazada:`, e);
        // Si así tampoco se puede, es la base: que tire.
        const rechazada = await acceso.guardarAccion(ctx, { ...entrante, datos: JSON_NULL() }, { aceptada: false, motivo: NO_SE_PUDO_GUARDAR });
        resultados.push({ id: rechazada.id, aceptada: rechazada.aceptada, motivo: rechazada.motivo, seq: rechazada.seq });
        continue;
      }
      if (v.ok) {
        estado = v.estado;
        seq = fila.seq;
        sinFoto += 1;
      }
      resultados.push({ id: fila.id, aceptada: fila.aceptada, motivo: fila.motivo, seq: fila.seq });
    }

    if (sinFoto >= CADA_INSTANTANEA) {
      // Con una aceptada que no se pudo volver a aplicar, la foto la dejaría afuera para siempre.
      if (cargado.fallidas.length > 0) console.error(`[comandos] No se escribe la instantánea: ${cargado.fallidas.length} aceptadas no se pudieron volver a aplicar (${cargado.fallidas.join(", ")}).`);
      else await acceso.guardarInstantanea(seq, estado);
    }
    return resultados;
  });
}

/** De quién es la base que ya tiene el equipo: hasta qué acción, con qué rol y de qué usuario. */
export type Desde = { seq: number; rol: string | null; usuario: string | null };

/**
 * Lo que ve ese rol, si cambió algo desde `desde`; `null` si está al día. Solo
 * está al día una base de este mismo usuario con este mismo rol: la de otro
 * (o la de antes de un cambio de rol) recibe el estado entero de quien pregunta.
 */
export async function traerEstado(db: Base, ctx: Contexto, desde: Desde | null): Promise<BaseDelEquipo | null> {
  const acceso = accesoA(db);
  const suya = desde !== null && desde.rol === String(ctx.rol) && desde.usuario === ctx.usuarioId;
  if (suya && (await acceso.ultimoSeqAceptado()) <= desde.seq) return null;
  const { estado, seq } = await cargarEstado(acceso);
  return { seq, rol: ctx.rol, estado: proyeccion(estado, ctx.rol) };
}

const error = (status: number, mensaje: string) => Response.json({ error: mensaje }, { status });

/** `POST /api/comandos`. 401 sin contexto, 400 si el lote no se puede leer o es muy largo, 403 si toca un id ajeno. */
export async function atenderComandos(db: Base, ctx: Contexto | null, cuerpo: unknown): Promise<Response> {
  if (!ctx) return error(401, "Hay que entrar.");
  const lote = leerLote(cuerpo);
  if (!lote) return error(400, "El pedido no tiene la forma esperada.");
  if (lote.length > MAX_LOTE) return error(400, `Son demasiados cambios juntos: van de a ${MAX_LOTE}.`);
  try {
    return Response.json({ resultados: await procesarComandos(db, ctx, lote) });
  } catch (e) {
    if (e instanceof AccesoDenegado) return error(403, e.message);
    throw e;
  }
}

/** `GET /api/estado?desde=<seq>&rol=<rol>&usuario=<id>`: de quién es la base del equipo. 204 si no cambió nada. */
export async function atenderEstado(db: Base, ctx: Contexto | null, consulta: URLSearchParams): Promise<Response> {
  if (!ctx) return error(401, "Hay que entrar.");
  const desde = consulta.get("desde");
  if (desde !== null && !/^\d+$/.test(desde)) return error(400, "`desde` va con un número.");
  const r = await traerEstado(db, ctx, desde === null ? null : { seq: Number(desde), rol: consulta.get("rol"), usuario: consulta.get("usuario") });
  return r ? Response.json(r) : new Response(null, { status: 204 });
}
