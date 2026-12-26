import type { DatosAuto } from "./acciones/carga";
import { buscarCliente, cambiarLocal, delLocal } from "./cambios";
import { SERVICIO_DETAILING } from "./detailing";
import { secadoLibre } from "./etapas";
import { DIA, MINUTO, hora, inicioDelDia } from "./formato";
import { deLocal, empezoA, esperandoEn, estadoDe, lavandoEn, type EstadoLavado } from "./lugares";
import { hola } from "./mensajes/comun";
import { minutosDeLavado } from "./negocio";
import { leerSalida } from "./salida";
import { enlaceWhatsApp } from "./telefono";
import type { Estado, Lavado, LocalId, ServicioId } from "./tipos";

/**
 * Hora de salida que organiza el día (odd/tasks/hora-salida.md, la «franja
 * simple»). A qué hora queda listo cada auto: lo que le falta de su servicio
 * (`minutosDeLavado`), el secado del local y, si espera, hasta que se libere un
 * lugar. Todo sale de `Estado.ahora`: el mismo estado da lo mismo en cualquier equipo.
 */

/** Supuesto de la reunión: el secado tarda 15 min. Cada local lo cambia en Ajustes → Cupos. */
export const MINUTOS_SECADO = 15;
export const minutosSecadoDe = (e: Estado, local: LocalId) => delLocal(e, local).minutosSecado ?? MINUTOS_SECADO;

/**
 * Cuándo queda listo cada auto de lavado que sigue adentro (Esperando, Lavando,
 * Secado), por id. Lo que ya se pasó de lo que tarda termina ahora, nunca en el
 * pasado. El que espera entra al primer lugar que se libera, en el orden de la
 * fila (el que sale antes primero); `nuevo`, el auto que se está por cargar, al
 * final de la fila. El cupo de secado no se simula: secar es corto.
 */
function simular(e: Estado, local: LocalId, nuevo?: ServicioId): { listos: Map<string, number>; nuevo: number | null } {
  const { ahora } = e;
  const secado = minutosSecadoDe(e, local) * MINUTO;
  const lava = (servicio: ServicioId) => minutosDeLavado(servicio) * MINUTO;
  const listos = new Map<string, number>();

  for (const l of deLocal(e, local).filter((x) => estadoDe(x) === "secado")) listos.set(l.id, Math.max((l.secado ?? ahora) + secado, ahora));

  // Cuándo se libera cada lugar: el que lava, al terminar; el libre, ya. Con más autos que lugares (bajaron los
  // lugares), los primeros que terminan no liberan uno.
  const lavando = lavandoEn(e, local);
  const lugares = delLocal(e, local).lugares;
  const fines = lavando.map((l) => {
    const fin = Math.max(empezoA(l) + lava(l.servicio), ahora);
    listos.set(l.id, fin + secado);
    return fin;
  });
  const libres = [...fines.sort((a, b) => a - b).slice(Math.max(0, fines.length - lugares)), ...Array<number>(Math.max(0, lugares - fines.length)).fill(ahora)];

  const entra = (servicio: ServicioId) => {
    libres.sort((a, b) => a - b);
    const fin = Math.max(libres.shift() ?? ahora, ahora) + lava(servicio);
    libres.push(fin);
    return fin + secado;
  };
  for (const l of esperandoEn(e, local)) listos.set(l.id, entra(l.servicio));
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
/**
 * «Puede estar 17:40»: un auto nuevo de ese servicio, al final de la fila de hoy,
 * redondeado a 5 min. Sin servicio elegido, ahora (redondeado): de ahí salen las horas rápidas.
 * Nunca pasa de hoy: si no llega antes de medianoche, `ULTIMA_HORA` (23:59).
 */
export const puedeEstar = (e: Estado, local: LocalId, servicio: ServicioId | null) =>
  Math.min(Math.ceil((servicio === null ? e.ahora : (simular(e, local, servicio).nuevo ?? e.ahora)) / CINCO) * CINCO, ultimaHora(e.ahora));

/** 23:59 del día de `t`: la última hora de salida que se puede cargar hoy. */
export const ultimaHora = (t: number) => inicioDelDia(t) + DIA - MINUTO;

const HORA = 60 * MINUTO;
/**
 * Las horas rápidas a partir de una sugerencia: las dos horas redondas que
 * siguen y la sugerencia + 1 h, sin repetir y sin pasar de hoy.
 */
export function horasRapidas(desde: number): { valor: number; texto: string }[] {
  const redonda = Math.floor(desde / HORA) * HORA + HORA;
  const todas = [
    { valor: redonda, texto: hora(redonda) },
    { valor: redonda + HORA, texto: hora(redonda + HORA) },
    { valor: desde + HORA, texto: "+1 h" },
  ];
  const fin = inicioDelDia(desde) + DIA;
  return todas.filter((h, i) => h.valor < fin && todas.findIndex((o) => o.valor === h.valor) === i);
}

export type Semaforo = "llega" | "justo" | "noLlega";
export const PALABRA_SEMAFORO: Record<Semaforo, string> = { llega: "Llega", justo: "Justo", noLlega: "No llega" };

/** Llega con 10 min o más de margen; justo, de 0 a 9; no llega si no le da el tiempo. Sin hora, nada. */
export function semaforo(salida: number | undefined, listo: number): Semaforo | null {
  if (salida === undefined) return null;
  // En minutos enteros, los que se ven: «listo ~» lleva los segundos de la carga y la salida no.
  const margen = Math.floor(salida / MINUTO) - Math.floor(listo / MINUTO);
  return margen >= 10 ? "llega" : margen >= 0 ? "justo" : "noLlega";
}

/** `lavado` siempre con hora de salida. */
export type ConSalida = Lavado & { salida: number };
export type ProximaSalida = { lavado: ConSalida; etapa: EstadoLavado; listo: number; semaforo: Semaforo | null };

/** Los que siguen adentro con hora de salida, del que sale antes al que más tarde. Los listos ya están en «Para retirar». */
export function proximasSalidas(e: Estado, local: LocalId): ProximaSalida[] {
  const listos = listosEstimados(e, local);
  return deLocal(e, local)
    .filter((l): l is ConSalida => l.salida !== undefined && l.listo === null)
    .sort((a, b) => a.salida - b.salida || a.entro - b.entro)
    .map((lavado) => {
      const listo = listos.get(lavado.id) ?? e.ahora;
      return { lavado, etapa: estadoDe(lavado), listo, semaforo: semaforo(lavado.salida, listo) };
    });
}

/** A cuántos minutos de la salida avisa si el auto todavía no llegó a Secado. */
export const MINUTOS_ALERTA = 30;
export type AlertaSalida = { lavado: ConSalida; etapa: "esperando" | "lavando"; listo: number; aSecado: boolean };

/** Los que salen en 30 min o menos (o ya se pasaron) y siguen en Esperando o Lavando, el más urgente primero. */
export function alertasSalida(e: Estado, local: LocalId): AlertaSalida[] {
  const listos = listosEstimados(e, local);
  const hayLugar = secadoLibre(e, local) > 0;
  return deLocal(e, local)
    .flatMap((lavado) => {
      const etapa = estadoDe(lavado);
      if ((etapa !== "esperando" && etapa !== "lavando") || lavado.salida === undefined) return [];
      if (lavado.salida - e.ahora > MINUTOS_ALERTA * MINUTO) return [];
      return [{ lavado: { ...lavado, salida: lavado.salida }, etapa, listo: listos.get(lavado.id) ?? e.ahora, aSecado: etapa === "lavando" && hayLugar }];
    })
    .sort((a, b) => a.lavado.salida - b.lavado.salida || a.lavado.entro - b.lavado.entro);
}

const ETAPA: Record<AlertaSalida["etapa"], string> = { esperando: "en cola", lavando: "en Lavando" };
/** «AF964WP Corolla sale 17:15 y sigue en Lavando» (o «sigue en cola»). */
export const textoAlerta = ({ lavado: l, etapa }: AlertaSalida) =>
  `${[l.patente, l.modelo].filter(Boolean).join(" ")} sale ${hora(l.salida)} y sigue ${ETAPA[etapa]}`;

/** El WhatsApp corto al cliente cuando se atrasa. Texto fijo por ahora (se podrá editar después). */
export function textoDemora(e: Estado, { lavado, listo }: AlertaSalida): string {
  const cliente = buscarCliente(e, lavado.clienteId);
  const saludo = cliente ? hola(cliente) : "¡Hola!";
  return `${saludo} Tu auto ${lavado.patente} va a estar listo a las ${hora(listo)}. Te avisamos apenas esté.`;
}

/** El enlace que abre WhatsApp con ese texto, como el aviso de listo. `null` sin cliente o con un teléfono de ejemplo. */
export function enlaceDemora(e: Estado, alerta: AlertaSalida): string | null {
  const cliente = buscarCliente(e, alerta.lavado.clienteId);
  return cliente ? enlaceWhatsApp(cliente.telefono, textoDemora(e, alerta)) : null;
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

/**
 * Hora obligatoria (S6): una carga NUEVA sin hora no entra, tampoco con «Espera
 * en el local» (el formulario manda la hora sugerida; sin ella no habría semáforo
 * ni aviso). La miran `admitir` (el equipo y el servidor), nunca el reductor: lo
 * cargado antes sin hora se sigue reaplicando. El detailing no la pide: puede quedarse días.
 */
export function faltaHora(d: DatosAuto): string | null {
  if (d.detailing === true || d.servicio === SERVICIO_DETAILING) return null;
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
