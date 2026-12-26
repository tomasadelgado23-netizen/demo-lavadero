import { horaConDia } from "../formato";
import { normalizarPatente } from "../patente";
import { sinCobrar } from "./caja";
import type { Estado, Lavado, LocalId } from "../tipos";

/** El último lavado terminado de cada cliente; con `local`, el último en ese local. */
export function ultimosLavados(e: Estado, local?: LocalId): Map<string, Lavado> {
  const mapa = new Map<string, Lavado>();
  for (const l of e.lavados) {
    if (local !== undefined && l.local !== local) continue;
    if (l.listo !== null && l.listo >= (mapa.get(l.clienteId)?.listo ?? 0)) mapa.set(l.clienteId, l);
  }
  return mapa;
}

export const ultimoLavado = (e: Estado, clienteId: string) => ultimosLavados(e).get(clienteId);

/**
 * «Para retirar»: los terminados en ese local que todavía no se pagaron, también
 * los de otros días, el que espera hace más primero (S4; QA final, S1). Se paga al retirar, así que cobrarlo es lo
 * que lo saca de la lista: son los mismos de «Falta cobrar» en Caja.
 */
export const paraRetirar = (e: Estado, local: LocalId) => sinCobrar(e, local);

export const YA_PARA_RETIRAR = "Ese auto ya está para retirar: cobralo antes de cargarlo de nuevo.";

/**
 * Si esa patente ya está en «Para retirar» de ese local (lavado o detailing):
 * otra carga lo duplicaría. Es una regla de lo nuevo (`admitir`) y el aviso del
 * formulario; la carga misma (`cargarAuto`) no la mira.
 */
export function yaParaRetirar(e: Estado, local: LocalId, patente: string): string | null {
  const p = normalizarPatente(patente);
  return p !== "" && paraRetirar(e, local).some((l) => l.patente === p) ? YA_PARA_RETIRAR : null;
}

/**
 * «Pendientes» del selector de locales (QA 23/12, S4): los autos activos del
 * local sin cobrar. Los de adentro (esperando, lavando, secado y detailing) y
 * los de «Para retirar». Los anulados ya no están en `lavados`.
 */
export const pendientesDe = (e: Estado, local: LocalId) =>
  e.lavados.filter((l) => l.local === local && l.listo === null).length + paraRetirar(e, local).length;

/** El renglón de «Para retirar»: cuándo quedó listo (con el día si no es hoy) y si al tocar Listo salió el aviso o no (reunión 16/12, S2). Sin dato, avisado. */
export const renglonParaRetirar = (l: Lavado, ahora: number) =>
  `listo ${horaConDia(l.listo ?? l.entro, ahora)} · ${l.avisado === false ? "sin avisar" : "avisado"}`;

/** Todo lo que se le hizo al cliente (o a uno de sus autos) en ese local, lo último primero. */
export const historial = (e: Estado, local: LocalId, clienteId: string, patente?: string): Lavado[] =>
  e.lavados
    .filter((l) => l.clienteId === clienteId && l.local === local && (patente === undefined || l.patente === patente))
    .toSorted((a, b) => b.entro - a.entro);
