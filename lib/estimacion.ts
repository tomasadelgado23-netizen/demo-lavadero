import type { DatosAuto } from "./acciones/carga";
import { buscarCliente, cambiarLocal, delLocal } from "./cambios";
import { SERVICIO_DETAILING } from "./detailing";
import { DIA, MINUTO, hora, inicioDelDia } from "./formato";
import { deLocal, empezoA, esperandoEn, estadoDe, lavandoEn } from "./lugares";
import { hola } from "./mensajes/comun";
import { minutosDeLavado } from "./negocio";
import { leerSalida } from "./salida";
import { enlaceWhatsApp } from "./telefono";
import type { Estado, Lavado, LocalId, ServicioId } from "./tipos";

/**
 * Hora de salida que organiza el día (odd/tasks/hora-salida.md, la «franja
 * simple»). A qué hora queda listo cada auto: lo que le falta de su servicio
 * (`minutosDeLavado`) y el secado del local, o de la duración que se eligió al cargarlo, y, si espera, hasta que se libere un
 * lugar. Todo sale de `Estado.ahora`: el mismo estado da lo mismo en cualquier equipo.
 */

/** Supuesto de la reunión: el secado tarda 15 min. Cada local lo cambia en Ajustes → Cupos. */
export const MINUTOS_SECADO = 15;
export const minutosSecadoDe = (e: Estado, local: LocalId) => delLocal(e, local).minutosSecado ?? MINUTOS_SECADO;

type Trabajo = Pick<Lavado, "local" | "duracion"> & { servicio: ServicioId | null };

/**
 * Lo que tarda un auto desde que empieza, en milisegundos: `lavado`, lo que ocupa
 * el lugar; `total`, hasta estar listo. La duración elegida al cargar es el
 * total: el secado sale de ahí y no se suma. Sin ella, el promedio de su servicio más el secado.
 */
export function tiemposDe(e: Estado, { local, servicio, duracion }: Trabajo): { lavado: number; total: number } {
  const secado = minutosSecadoDe(e, local) * MINUTO;
  if (duracion !== undefined) return { lavado: Math.max(0, duracion * MINUTO - secado), total: duracion * MINUTO };
  const lavado = servicio === null ? 0 : minutosDeLavado(delLocal(e, local).catalogo, servicio) * MINUTO;
  return { lavado, total: lavado + secado };
}

/**
 * Cuándo queda listo cada auto de lavado que sigue adentro (Esperando, Lavando,
 * Secado), por id. Lo que ya se pasó de lo que tarda termina ahora, nunca en el
 * pasado. El que espera entra al primer lugar que se libera, en el orden de la
 * fila (el que sale antes primero), también el de la cola manual; `nuevo`, el auto que se está por cargar, al
 * final de la fila. El cupo de secado no se simula: secar es corto.
 */
function simular(e: Estado, local: LocalId, nuevo?: Trabajo): { listos: Map<string, number>; nuevo: number | null } {
  const { ahora } = e;
  const secado = minutosSecadoDe(e, local) * MINUTO;
  const listos = new Map<string, number>();

  for (const l of deLocal(e, local).filter((x) => estadoDe(x) === "secado")) listos.set(l.id, Math.max((l.secado ?? ahora) + secado, ahora));

  // Cuándo se libera cada lugar: el que lava, al terminar; el libre, ya. Con más autos que lugares (bajaron los
  // lugares), los primeros que terminan no liberan uno.
  const lavando = lavandoEn(e, local);
  const lugares = delLocal(e, local).lugares;
  const fines = lavando.map((l) => {
    const { lavado, total } = tiemposDe(e, l);
    const fin = Math.max(empezoA(l) + lavado, ahora);
    // Con una duración que no pasa del secado no hay lavado que esperar: vale la duración, sin correrse a cada minuto.
    listos.set(l.id, lavado === 0 ? Math.max(empezoA(l) + total, ahora) : fin + total - lavado);
    return fin;
  });
  const libres = [...fines.sort((a, b) => a - b).slice(Math.max(0, fines.length - lugares)), ...Array<number>(Math.max(0, lugares - fines.length)).fill(ahora)];

  const entra = (trabajo: Trabajo) => {
    libres.sort((a, b) => a - b);
    const { lavado, total } = tiemposDe(e, trabajo);
    const empieza = Math.max(libres.shift() ?? ahora, ahora);
    libres.push(empieza + lavado);
    return empieza + total;
  };
  for (const l of esperandoEn(e, local)) listos.set(l.id, entra(l));
  return { listos, nuevo: nuevo === undefined ? null : entra(nuevo) };
}

// El estado no se modifica (cada comando da uno nuevo): la cuenta se hace una vez por estado y local, y todas las
// tarjetas del tablero la comparten.
const calculados = new WeakMap<Estado, Map<LocalId, Map<string, number>>>();
export function listosEstimados(e: Estado, local: LocalId): ReadonlyMap<string, number> {
  const porLocal = calculados.get(e) ?? new Map<LocalId, Map<string, number>>();
  calculados.set(e, porLocal);
  const listos = porLocal.get(local) ?? simular(e, local).listos;
  porLocal.set(local, listos);
  return listos;
}

/** El listo estimado de un auto que sigue adentro; `null` si ya está listo o es de detailing. */
export const listoDe = (e: Estado, l: Lavado) => listosEstimados(e, l.local).get(l.id) ?? null;

const CINCO = 5 * MINUTO;
/** Lo que se le suma a la hora sugerida: sin esto quedaba en rojo a los minutos de cargarlo (QA 31/12, S2). */
const MARGEN_SUGERIDA = 15 * MINUTO;
/**
 * «Puede estar 17:40»: un auto nuevo de ese servicio, al final de la fila de hoy,
 * más el margen y redondeado a 5 min. Con `duracion` (minutos), tarda eso y no el promedio del servicio.
 * Sin servicio ni duración, ahora (redondeado): de ahí salen las horas rápidas.
 * Nunca pasa de hoy: si no llega antes de medianoche, `ULTIMA_HORA` (23:59).
 */
export function puedeEstar(e: Estado, local: LocalId, servicio: ServicioId | null, duracion?: number): number {
  const desde = servicio === null && duracion === undefined ? e.ahora : listoDelNuevo(e, local, servicio, duracion) + MARGEN_SUGERIDA;
  return redondaDeHoy(desde, e.ahora);
}

/** «Puede estar» para uno que ya está adentro: lo que le falta a él, con el mismo margen. */
export const puedeEstarAdentro = (e: Estado, l: Lavado) => redondaDeHoy((listoDe(e, l) ?? e.ahora) + MARGEN_SUGERIDA, e.ahora);

/** A los 5 min que siguen, sin pasar de hoy. */
const redondaDeHoy = (t: number, ahora: number) => Math.min(Math.ceil(t / CINCO) * CINCO, ultimaHora(ahora));

/** Cuándo queda listo un auto nuevo, sin el margen. */
const listoDelNuevo = (e: Estado, local: LocalId, servicio: ServicioId | null, duracion?: number) => simular(e, local, { local, servicio, duracion }).nuevo ?? e.ahora;

/** Un auto nuevo de ese servicio no está listo antes de medianoche: lo dice la cuenta, no el margen. */
export const noLlegaHoy = (e: Estado, local: LocalId, servicio: ServicioId) => listoDelNuevo(e, local, servicio) >= inicioDelDia(e.ahora) + DIA;

/** 23:59 del día de `t`: la última hora de salida que se puede cargar hoy. */
export const ultimaHora = (t: number) => inicioDelDia(t) + DIA - MINUTO;

const HORA = 60 * MINUTO;
/**
 * Las horas rápidas a partir de una sugerencia: las dos horas redondas que
 * siguen, sin pasar de hoy.
 */
export function horasRapidas(desde: number): number[] {
  const redonda = Math.floor(desde / HORA) * HORA + HORA;
  return [redonda, redonda + HORA].filter((h) => h < inicioDelDia(desde) + DIA);
}

export type Semaforo = "llega" | "noLlega";

/** Si llega o no a la hora de salida. Sin hora, nada. No hay un «justo»: el margen ya va en la hora sugerida. */
export function semaforo(salida: number | undefined, listo: number): Semaforo | null {
  if (salida === undefined) return null;
  // En minutos enteros, los que se ven: «listo ~» lleva los segundos de la carga y la salida no.
  const margen = Math.floor(salida / MINUTO) - Math.floor(listo / MINUTO);
  return margen >= 0 ? "llega" : "noLlega";
}

/** Lo que hace falta para avisar una demora: el auto y a qué hora va a estar. */
export type Demora = { lavado: Lavado; listo: number };

/** El WhatsApp corto al cliente cuando se atrasa. Texto fijo por ahora (se podrá editar después). */
export function textoDemora(e: Estado, { lavado, listo }: Demora): string {
  const cliente = buscarCliente(e, lavado.clienteId);
  const saludo = cliente ? hola(cliente) : "¡Hola!";
  return `${saludo} Tu vehículo ${lavado.patente} va a estar listo a las ${hora(listo)}. Te avisamos apenas esté.`;
}

/** El enlace que abre WhatsApp con ese texto, como el aviso de listo. `null` sin cliente. */
export function enlaceDemora(e: Estado, demora: Demora): string | null {
  const cliente = buscarCliente(e, demora.lavado.clienteId);
  return cliente ? enlaceWhatsApp(cliente.telefono, textoDemora(e, demora)) : null;
}

export type ResultadoMinutosSecado = { ok: true; estado: Estado } | { ok: false; errores: { minutos: string } };

/** El dueño cambia cuántos minutos tarda el secado en un local (Ajustes → Cupos). */
export function editarMinutosSecado(e: Estado, local: LocalId, texto: string): ResultadoMinutosSecado {
  const t = texto.trim();
  const minutos = /^\d+$/.test(t) ? Number(t) : NaN;
  if (!(minutos >= 1 && minutos <= 120)) return { ok: false, errores: { minutos: "Poné cuántos minutos tarda el secado, de 1 a 120." } };
  return { ok: true, estado: cambiarLocal(e, local, { minutosSecado: minutos }) };
}

export const ERROR_HORA_OBLIGATORIA = 'Poné a qué hora lo retira, o tocá "Espera en el local".';

export const ERROR_HORA_PASADA = "Esa hora ya pasó. Poné a qué hora lo retira.";

/**
 * Una hora de retiro de hoy que ya pasó, en minutos enteros: la de ahora vale
 * (QA final, S7). Vacía o mal escrita, no: eso lo dicen otros errores. La miran
 * solo los formularios, nunca `admitir`: con otro reloj o sin internet, el
 * servidor rechazaría un auto ya cargado.
 */
export function horaPasada(texto: string, ahora: number): boolean {
  const salida = leerSalida(texto, ahora);
  return salida !== null && Math.floor(salida / MINUTO) < Math.floor(ahora / MINUTO);
}

const MAX_DURACION = 720;
export const ERROR_DURACION = `La duración va en minutos enteros, de 1 a ${MAX_DURACION}.`;
export const ERROR_DURACION_DETAILING = "Un detailing no lleva duración.";

const esDetailing = (d: DatosAuto) => d.detailing === true || d.servicio === SERVICIO_DETAILING;

/** Qué duración entra en una carga NUEVA. Solo en `admitir`, como `faltaHora`. */
export function duracionInvalida(d: DatosAuto): string | null {
  if (d.duracion === undefined) return null;
  if (esDetailing(d)) return ERROR_DURACION_DETAILING;
  return Number.isInteger(d.duracion) && d.duracion >= 1 && d.duracion <= MAX_DURACION ? null : ERROR_DURACION;
}

/**
 * Hora obligatoria (S6): una carga NUEVA sin hora no entra, tampoco con «Espera
 * en el local» (el formulario manda la hora sugerida; sin ella no habría semáforo
 * ni aviso). La miran `admitir` (el equipo y el servidor), nunca el reductor: lo
 * cargado antes sin hora se sigue reaplicando. El detailing no la pide: puede quedarse días.
 */
export function faltaHora(d: DatosAuto): string | null {
  if (esDetailing(d)) return null;
  return (d.salida ?? "").trim() === "" ? ERROR_HORA_OBLIGATORIA : null;
}

/**
 * Prueba profunda, DEF-B2: un auto que pasa de Detailing al lavado entra al
 * tablero de hoy y necesita la hora de retiro, como una carga nueva. Solo en
 * `admitir`: un cambio guardado antes sin hora se sigue reaplicando.
 */
export function faltaHoraAlCambiar(e: Estado, d: { lavadoId: string; servicio: ServicioId; salida?: string }): string | null {
  const lavado = e.lavados.find((l) => l.id === d.lavadoId);
  if (!lavado?.detailing || d.servicio === SERVICIO_DETAILING) return null;
  return (d.salida ?? "").trim() === "" ? ERROR_HORA_OBLIGATORIA : null;
}
