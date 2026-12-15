import { hora } from "../formato";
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

/** Los autos que se están lavando; el que entró primero, primero. */
export const enElLavadero = (e: Estado, local: LocalId) =>
  e.lavados.filter((l) => l.listo === null && l.local === local).sort((a, b) => a.entro - b.entro);

/**
 * «Para retirar»: los terminados hoy en ese local que todavía no se pagaron, el
 * que espera hace más primero (S4). Se paga al retirar, así que cobrarlo es lo
 * que lo saca de la lista: son los mismos de «Por cobrar» de ese local.
 */
export const paraRetirar = (e: Estado, local: LocalId) => sinCobrar(e, local);

/** El renglón de «Para retirar»: al tocar Listo el aviso ya salió. */
export const renglonParaRetirar = (l: Lavado) => `listo ${hora(l.listo ?? l.entro)} · avisado`;

/** Todo lo que se le hizo al cliente (o a uno de sus autos) en ese local, lo último primero. */
export const historial = (e: Estado, local: LocalId, clienteId: string, patente?: string): Lavado[] =>
  e.lavados
    .filter((l) => l.clienteId === clienteId && l.local === local && (patente === undefined || l.patente === patente))
    .toSorted((a, b) => b.entro - a.entro);
