import { sql } from "drizzle-orm";

import { esTipoComando, intentar, type Comando } from "@/lib/comandos";
import { AVISO_LISTO_ORIGINAL, CATALOGO_INICIAL, DIAS_CERA, HORARIO_INICIAL, LUGARES_INICIAL, NEGOCIO, SEGUIMIENTO_INICIAL } from "@/lib/negocio";
import { proyeccion } from "@/lib/proyeccion";
import { MAX_LOTE, type Base as BaseDelEquipo, type Resultado } from "@/lib/sincronizacion/cola";
import { horaDePared } from "@/lib/sincronizacion/reloj";
import type { DatosLocal, Estado, Fallida } from "@/lib/tipos";
import { AccesoDenegado, SIN_PERFIL, accesoA, type Base, type Contexto, type SinPerfil } from "./acceso";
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
/** Un comando con una hora que no puede ser: se rechaza solo, sin trabar el lote. */
export const HORA_MALA = "La hora del equipo está mal.";
/** Con sesión pero sin perfil: el que entró no tiene rol ni local (403). */
export const SIN_LOCAL_ASIGNADO = "Tu usuario no tiene un local asignado. Pedile al dueño que te lo asigne.";
/** Las horas que se aceptan: un timestamp de Postgres más allá falla al guardar. */
const HORA_MIN = Date.UTC(2000, 0, 1);
const HORA_MAX = Date.UTC(2100, 0, 1);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lo mínimo para guardar un comando: id y tipo. `hora` `null`: no era una hora válida (queda rechazado solo él). Lo demás se revisa por tipo. */
type Crudo = { id: string; tipo: string; datos: unknown; hora: number | null };

const horaValida = (hora: unknown): hora is number => typeof hora === "number" && hora >= HORA_MIN && hora < HORA_MAX;

/**
 * El cuerpo de `POST /api/comandos`: `{ comandos: [...] }`. `null` si no se
 * puede ni guardar (sin id UUID o sin tipo). El id es un UUID: así nunca choca
 * con el id de algo que ya está en el estado. Una hora mala no traba el lote.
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
    crudos.push({ id, tipo, datos, hora: horaValida(hora) ? hora : null });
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
 * reglas después de un deploy). Se saltean y se anotan en `estado.fallidas`: el dueño
 * las ve en Ajustes, la instantánea las lleva (así no se vuelven a probar en cada pedido)
 * y la acción sigue entera en `acciones`, sin perderse.
 */
async function cargarEstado(acceso: Acceso) {
  const foto = await acceso.ultimaInstantanea();
  const despues = await acceso.aceptadasDesde(foto?.seq ?? 0);
  let estado = (foto?.estado as Estado | undefined) ?? estadoInicial();
  const fallidas: Fallida[] = [];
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
    fallidas.push({ id: a.id, seq: a.seq, tipo: a.tipo, motivo });
  }
  if (fallidas.length > 0) estado = { ...estado, fallidas: [...(estado.fallidas ?? []), ...fallidas] };
  return { estado, seq: despues.at(-1)?.seq ?? foto?.seq ?? 0, sinFoto: despues.length, fallidas };
}

const JSON_NULL = () => sql`'null'::jsonb`;
const demasiadoGrande = (datos: unknown) => (JSON.stringify(datos) ?? "").length > MAX_DATOS;

type Veredicto = { ok: true; estado: Estado; comando: Comando } | { ok: false; motivo: string };

/** Si el comando entra: forma, permiso del rol y que se pueda aplicar ahora. */
function decidir(ctx: Contexto, estado: Estado, c: Crudo): Veredicto {
  if (c.hora === null) return { ok: false, motivo: HORA_MALA };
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
 * Un comando que la base no puede guardar por sus datos (SQLSTATE clase 22 o
 * 23) queda rechazado (sin sus datos) y el lote sigue; cualquier otra falla de
 * la base (timeout, cancelación, conexión) tira (500) y el equipo reintenta.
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
      // Con la hora mala se guarda la del servidor: la columna no acepta una fuera de rango.
      const entrante = { id: c.id, tipo: c.tipo, datos, hora: new Date(c.hora ?? Date.now()), local };
      let fila;
      try {
        // En un savepoint: si la base no lo acepta, se deshace solo este y el lote sigue.
        fila = await tx.transaction((sp) => accesoA(sp).guardarAccion(ctx, entrante, v.ok ? { aceptada: true, motivo: null } : { aceptada: false, motivo: v.motivo }));
      } catch (e) {
        if (e instanceof AccesoDenegado || !esDeLosDatos(e)) throw e;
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
      await acceso.guardarInstantanea(seq, estado);
      // Las que no se pudieron volver a aplicar quedan selladas en la foto (`estado.fallidas`): se avisa una vez, acá.
      if (cargado.fallidas.length > 0) {
        const lista = cargado.fallidas.map((f) => `${f.id} (seq ${f.seq}, ${f.tipo}): ${f.motivo}`).join("; ");
        console.error(`[comandos] ${cargado.fallidas.length} aceptadas ya no se pudieron volver a aplicar; quedan en \`fallidas\` y en \`acciones\`: ${lista}`);
      }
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

/** El SQLSTATE de un error de Postgres, también envuelto (Drizzle lo pone en `cause`). */
function sqlstate(e: unknown): string | null {
  for (let x = e, vueltas = 0; typeof x === "object" && x !== null && vueltas < 5; x = (x as { cause?: unknown }).cause, vueltas++) {
    const codigo = (x as { code?: unknown }).code;
    if (typeof codigo === "string" && /^[0-9A-Z]{5}$/.test(codigo)) return codigo;
  }
  return null;
}

/** Solo un error de los datos (clase 22: dato inválido; 23: restricción) es culpa del comando. */
const esDeLosDatos = (e: unknown) => /^2[23]/.test(sqlstate(e) ?? "");

const error = (status: number, mensaje: string) => Response.json({ error: mensaje }, { status });
const sinPerfil = () => Response.json({ error: SIN_LOCAL_ASIGNADO, codigo: SIN_PERFIL }, { status: 403 });

/**
 * `POST /api/comandos`. 401 sin sesión, 403 sin perfil o si toca un id ajeno, 400 si el lote no se puede leer.
 * Más de `MAX_LOTE`: atiende los primeros y contesta solo por esos; el equipo reenvía el resto.
 */
export async function atenderComandos(db: Base, ctx: Contexto | SinPerfil | null, cuerpo: unknown): Promise<Response> {
  if (!ctx) return error(401, "Hay que entrar.");
  if (ctx === SIN_PERFIL) return sinPerfil();
  const lote = leerLote(cuerpo);
  if (!lote) return error(400, "El pedido no tiene la forma esperada.");
  try {
    return Response.json({ resultados: await procesarComandos(db, ctx, lote.slice(0, MAX_LOTE)) });
  } catch (e) {
    if (e instanceof AccesoDenegado) return error(403, e.message);
    throw e;
  }
}

/** `GET /api/estado?desde=<seq>&rol=<rol>&usuario=<id>`: de quién es la base del equipo. 204 si no cambió nada. */
export async function atenderEstado(db: Base, ctx: Contexto | SinPerfil | null, consulta: URLSearchParams): Promise<Response> {
  if (!ctx) return error(401, "Hay que entrar.");
  if (ctx === SIN_PERFIL) return sinPerfil();
  const desde = consulta.get("desde");
  if (desde !== null && !/^\d+$/.test(desde)) return error(400, "`desde` va con un número.");
  const r = await traerEstado(db, ctx, desde === null ? null : { seq: Number(desde), rol: consulta.get("rol"), usuario: consulta.get("usuario") });
  return r ? Response.json(r) : new Response(null, { status: 204 });
}
