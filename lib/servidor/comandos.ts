import { sql } from "drizzle-orm";

import { veTodo } from "@/lib/acceso";
import { admitir, esTipoComando, intentar, type Comando } from "@/lib/comandos";
import { AVISO_LISTO_ORIGINAL, CATALOGO_INICIAL, DIAS_CERA, HORARIO_INICIAL, LUGARES_NEGOCIO_NUEVO, NEGOCIO, SEGUIMIENTO_INICIAL } from "@/lib/negocio";
import { proyeccion } from "@/lib/proyeccion";
import { MAX_LOTE, type Base as BaseDelEquipo, type Resultado } from "@/lib/sincronizacion/cola";
import { horaDePared } from "@/lib/sincronizacion/reloj";
import type { DatosLocal, Estado, Fallida } from "@/lib/tipos";
import { AccesoDenegado, SIN_PERFIL, USUARIO_SISTEMA, accesoA, type Base, type Contexto, type SinPerfil } from "./acceso";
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
export const CANDADO = 7_150_001;
/** Una fallida reaplicada a mano (`scripts/reaplicar-fallidas.ts`): la acción del sistema que la lleva en `datos`. */
export const REAPLICAR_FALLIDA = "reaplicarFallida";
/** Los `datos` de `REAPLICAR_FALLIDA`: la fallida original, con su hora. */
export type DatosReaplicada = { id: string; tipo: string; datos: unknown; hora: number };

export const FORMA_INVALIDA = "El pedido no tiene la forma esperada.";
/** Cuántos comandos entran en un `POST`: el equipo manda su cola de a tantos (y el candado dura poco). */
export { MAX_LOTE };
/** Los `datos` de un comando, en JSON, hasta tantos caracteres. Lo de la pantalla anda muy por debajo. */
export const MAX_DATOS = 16_000;
export const DATOS_GRANDES = "Los datos de este cambio son demasiado grandes.";
export const NO_SE_PUDO_GUARDAR = "No se pudo guardar este cambio.";
/** Un comando con una hora que no puede ser: se rechaza solo, sin trabar el lote. */
export const HORA_MALA = "La hora del equipo está mal.";
/**
 * Prueba profunda, D1: un comando más de `ADELANTO_MAXIMO` adelante del reloj
 * del servidor (hora de pared de Córdoba) es de un equipo con la fecha mal:
 * entra con la hora del servidor (ver `procesarComandos`). Una hora del pasado
 * no se toca: la cola sin internet llega después.
 */
export const ADELANTO_MAXIMO = 10 * 60_000;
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
  lugares: LUGARES_NEGOCIO_NUEVO,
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

export type Aceptada = Awaited<ReturnType<Acceso["aceptadasDesde"]>>[number];

/** Aplica un comando guardado con la misma función que el equipo; lo que tire es un motivo. */
export function aplicarGuardado(estado: Estado, c: { id: string; tipo: string; datos: unknown; hora: number; local: number | null }): { ok: true; estado: Estado } | { ok: false; motivo: string } {
  try {
    return intentar(estado, c as Comando);
  } catch (e) {
    return { ok: false, motivo: e instanceof Error ? e.message : String(e) };
  }
}

/** Vuelve a aplicar una aceptada guardada, con la misma función que el equipo. */
const reaplicar = (estado: Estado, a: Aceptada) => aplicarGuardado(estado, { ...a, hora: a.hora.getTime() });

/**
 * Una fallida reaplicada a mano: se aplica (con su id y su hora originales)
 * solo si sigue en `fallidas`; si la original ya entró en su turno, no hace nada.
 * Al aplicarse sale de `fallidas`. El reloj del estado sigue donde estaba.
 * Solo cuenta si la guardó el sistema (ver `cargarEstado`).
 */
function reaplicarFallida(estado: Estado, a: Aceptada, fallidas: Fallida[]): { ok: true; estado: Estado } | { ok: false; motivo: string } {
  const d = a.datos as DatosReaplicada;
  const i = fallidas.findIndex((f) => f.id === d.id);
  if (i < 0) return { ok: true, estado };
  const r = aplicarGuardado(estado, { ...d, local: a.local });
  if (!r.ok) return r;
  fallidas.splice(i, 1);
  return { ok: true, estado: { ...r.estado, ahora: estado.ahora } };
}

/** Las fallidas que este proceso ya avisó en el log: cada una, una sola vez. */
const avisadas = new Set<string>();

/**
 * El `Estado` completo: la última instantánea y las aceptadas después, aplicadas en orden.
 * `fallidas`: aceptadas que ya no se pueden volver a aplicar (por ejemplo, un cambio de
 * reglas después de un deploy). Se saltean y se anotan en `estado.fallidas`: el dueño
 * las ve en Ajustes, la instantánea las lleva y la acción sigue entera en `acciones`.
 * Las de la instantánea nunca se vuelven a aplicar solas: la foto ya tiene todo lo
 * aceptado después, y aplicarlas encima podría pisarlo. Se reaplican a mano, con
 * `scripts/reaplicar-fallidas.ts`. Cada fallida nueva se avisa en el log una vez por proceso.
 */
export async function cargarEstado(acceso: Acceso) {
  const foto = await acceso.ultimaInstantanea();
  const despues = await acceso.aceptadasDesde(foto?.seq ?? 0);
  let estado = (foto?.estado as Estado | undefined) ?? estadoInicial();
  const fallidas: Fallida[] = [...(estado.fallidas ?? [])];

  for (const a of despues) {
    if (a.tipo === REAPLICAR_FALLIDA && a.usuarioId === USUARIO_SISTEMA) {
      const r = reaplicarFallida(estado, a, fallidas);
      if (r.ok) estado = r.estado;
      // La original sigue en `fallidas`: no se anota otra con el id del sistema, solo se avisa (una vez por proceso).
      else if (!avisadas.has(a.id)) {
        avisadas.add(a.id);
        console.error(`[comandos] La reaplicada ${a.id} (seq ${a.seq}) de ${(a.datos as DatosReaplicada).id} ya no se pudo volver a aplicar; la original sigue en \`fallidas\`: ${r.motivo}`);
      }
      continue;
    }
    // Una `REAPLICAR_FALLIDA` que no es del sistema no reaplica nada: va como cualquier otra (y no entra).
    const r = reaplicar(estado, a);
    if (r.ok) estado = r.estado;
    else fallidas.push({ id: a.id, seq: a.seq, tipo: a.tipo, motivo: r.motivo });
  }

  estado = { ...estado, fallidas };
  if (fallidas.length === 0) delete estado.fallidas;

  const nuevas = fallidas.filter((f) => !avisadas.has(f.id));
  if (nuevas.length > 0) {
    for (const f of nuevas) avisadas.add(f.id);
    const lista = nuevas.map((f) => `${f.id} (seq ${f.seq}, ${f.tipo}): ${f.motivo}`).join("; ");
    console.error(`[comandos] ${nuevas.length} aceptadas ya no se pudieron volver a aplicar; quedan en \`fallidas\` y en \`acciones\`: ${lista}`);
  }
  return { estado, seq: despues.at(-1)?.seq ?? foto?.seq ?? 0, sinFoto: despues.length };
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
    // Las reglas de lo nuevo (`admitir`) se miran solo acá: al rearmar el estado, lo aceptado se reaplica igual.
    const motivo = admitir(estado, comandoConLocal);
    if (motivo) return { ok: false, motivo };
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
 * Solo un error determinista de la base (ver `esDeterminista`: datos,
 * restricciones, límites) deja el comando rechazado (sin sus datos) y el lote
 * sigue: reenviarlo daría lo mismo. Cualquier otro (lock timeout, sin código, del
 * driver…) tira (500) y no guarda nada: el equipo reenvía el lote entero y en
 * orden, esperando cada vez más, sin perder el comando que falla. `real`: el
 * reloj del servidor. Un comando nuevo más de `ADELANTO_MAXIMO` adelante de su
 * hora de pared se decide y se guarda con esa hora de pared: nunca traba la cola
 * y lo guardado se reaplica igual.
 */
export async function procesarComandos(db: Base, ctx: Contexto, lote: Crudo[], real: Date = new Date()): Promise<Resultado[]> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(${CANDADO})`);
    const acceso = accesoA(tx);
    let { estado, seq, sinFoto } = await cargarEstado(acceso);
    const resultados: Resultado[] = [];

    for (const crudo of lote) {
      const existente = await acceso.accionPorId(ctx, crudo.id);
      if (existente) {
        resultados.push({ id: existente.id, aceptada: existente.aceptada, motivo: existente.motivo, seq: existente.seq });
        continue;
      }
      // Solo lo nuevo: lo guardado se reaplica con su hora, sin mirar el reloj.
      const pared = horaDePared(real);
      const c = crudo.hora !== null && crudo.hora > pared + ADELANTO_MAXIMO ? { ...crudo, hora: pared } : crudo;
      const v = decidir(ctx, estado, c);
      // Lo rechazado queda en el local de quien lo mandó (el dueño y el desarrollador: sin local); nunca en uno ajeno.
      const local = v.ok ? v.comando.local : veTodo(ctx.rol) ? null : ctx.rol;
      // Sin datos se guarda el JSON `null` (la columna no acepta NULL). Los demasiado grandes, tampoco se guardan.
      const datos = v.ok || v.motivo !== DATOS_GRANDES ? (c.datos ?? JSON_NULL()) : JSON_NULL();
      // Con la hora mala se guarda la del servidor: la columna no acepta una fuera de rango.
      const entrante = { id: c.id, tipo: c.tipo, datos, hora: new Date(c.hora ?? Date.now()), local };
      let fila;
      try {
        // En un savepoint: si la base no lo acepta, se deshace solo este y el lote sigue.
        fila = await tx.transaction((sp) => accesoA(sp).guardarAccion(ctx, entrante, v.ok ? { aceptada: true, motivo: null } : { aceptada: false, motivo: v.motivo }));
      } catch (e) {
        if (e instanceof AccesoDenegado || !esDeterminista(e)) throw e;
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

    if (sinFoto >= CADA_INSTANTANEA) await acceso.guardarInstantanea(seq, estado);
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

/** Los `code` de un error y de sus causas (Drizzle pone el de Postgres en `cause`). */
function codigos(e: unknown): string[] {
  const todos: string[] = [];
  for (let x = e, vueltas = 0; typeof x === "object" && x !== null && vueltas < 5; x = (x as { cause?: unknown }).cause, vueltas++) {
    const codigo = (x as { code?: unknown }).code;
    if (typeof codigo === "string") todos.push(codigo);
  }
  return todos;
}

/**
 * Una falla que reenviando da lo mismo: SQLSTATE clase 22 (datos, como el
 * carácter nulo en jsonb), 23 (restricciones) o 54 (límites). Cualquier otra
 * (lock timeout 55P03, sin código, del driver como `UND_ERR_SOCKET`…) puede
 * andar reintentando: perder un cobro por eso sería peor.
 */
const esDeterminista = (e: unknown) => codigos(e).some((c) => /^(?:22|23|54)[0-9A-Z]{3}$/.test(c));

const error = (status: number, mensaje: string) => Response.json({ error: mensaje }, { status });
const sinPerfil = () => Response.json({ error: SIN_LOCAL_ASIGNADO, codigo: SIN_PERFIL }, { status: 403 });

/**
 * `POST /api/comandos`. 401 sin sesión, 403 sin perfil o si toca un id ajeno, 400 si el lote no se puede leer.
 * Más de `MAX_LOTE`: atiende los primeros y contesta solo por esos; el equipo reenvía el resto.
 */
export async function atenderComandos(db: Base, ctx: Contexto | SinPerfil | null, cuerpo: unknown, real: Date = new Date()): Promise<Response> {
  if (!ctx) return error(401, "Hay que entrar.");
  if (ctx === SIN_PERFIL) return sinPerfil();
  const lote = leerLote(cuerpo);
  if (!lote) return error(400, "El pedido no tiene la forma esperada.");
  try {
    return Response.json({ resultados: await procesarComandos(db, ctx, lote.slice(0, MAX_LOTE), real) });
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
