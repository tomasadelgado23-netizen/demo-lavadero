/*
 * QA 23/12, S2: anular un lavado cargado por error (o el cliente se fue) y
 * volver una etapa atrás. Anular no borra: el lavado pasa a `anulados` con la
 * hora y el motivo, y sale de las colas, la caja y Finanzas. Un cobrado no se
 * anula ni vuelve: primero se deshace el cobro.
 */
import { NO_CORRESPONDE } from "../comandos";
import { detailingLibre, hacerLugarDetailing } from "../detailing";
import { SIN_LUGAR_SECADO, secadoLibre } from "../etapas";
import { SIN_LUGAR_LAVANDO, estadoDe, hacerLugar, lugaresLibres } from "../lugares";
import type { Estado, Lavado } from "../tipos";

/** Un lavado que no está (ya anulado, o de otro equipo) o sin etapa anterior: `NO_CORRESPONDE`. */
export type ResultadoEtapa = { ok: true; estado: Estado } | { ok: false; errores: { lavado?: string } };

export const PRIMERO_DESHACER_COBRO = "Primero deshacé el cobro.";
export const SIN_LUGAR_DETAILING = "Detailing lleno";

const no = (lavado: string): ResultadoEtapa => ({ ok: false, errores: { lavado } });

/** Lo que pregunta la tarjeta antes de anular. */
export const textoAnular = (patente: string) => `¿Anular el lavado de ${patente}? Sale de la lista y de la caja.`;

/** Sale de donde estaba y, si ocupaba lugar, entra el que espera (como al tocar «Listo»). */
export function anularLavado(e: Estado, lavadoId: string, motivo?: string): ResultadoEtapa {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado) return no(NO_CORRESPONDE);
  if (lavado.cobro) return no(PRIMERO_DESHACER_COBRO);
  const texto = motivo?.trim();
  const anulado: Lavado = { ...lavado, anulado: texto ? { hora: e.ahora, motivo: texto } : { hora: e.ahora } };
  const sinEl = { ...e, lavados: e.lavados.filter((l) => l.id !== lavadoId), anulados: [...(e.anulados ?? []), anulado] };
  const liberar = lavado.detailing ? hacerLugarDetailing : hacerLugar;
  return { ok: true, estado: liberar(sinEl, lavado.local) };
}

/**
 * La etapa a la que vuelve, para el botón «Volver a …». `null`: no vuelve
 * (esperando, lavando, en detailing o cobrado).
 */
export function etapaAnterior(l: Lavado): "Lavando" | "Secado" | "Detailing" | null {
  const etapa = estadoDe(l);
  if (etapa === "secado") return "Lavando";
  if (etapa !== "listo") return null;
  if (l.detailing) return "Detailing";
  return l.secado === undefined ? "Lavando" : "Secado";
}

/** «Volver a la espera»: un auto en Lavando, por un «Lavar» tocado por error (cola-y-carga, S1). */
export const vuelveALaCola = (l: Lavado) => !l.detailing && estadoDe(l) === "lavando";

/** Queda como recién cargado, esperando «Lavar»; en su lugar entra el que entra solo. */
function volverALaCola(e: Estado, lavado: Lavado): ResultadoEtapa {
  if (!vuelveALaCola(lavado)) return no(NO_CORRESPONDE);
  const enCola: Lavado = { ...lavado, esperando: true, colaManual: true };
  delete enCola.empezo;
  return { ok: true, estado: hacerLugar({ ...e, lavados: e.lavados.map((l) => (l.id === lavado.id ? enCola : l)) }, lavado.local) };
}

/**
 * Secado → Lavando; Listo (sin cobrar) → Secado (desde la reunión en Alvear,
 * todo auto del lavado se termina desde Secado; un listo de antes que no pasó
 * por secado vuelve a Lavando); un detailing listo vuelve a Detailing. Respeta el cupo de la etapa:
 * lleno, no vuelve y dice cuál. De Lavando se vuelve a la cola solo con
 * `aCola`: si dos equipos tocan «Volver a Lavando», el segundo no lo saca de ahí.
 */
export function volverEtapa(e: Estado, lavadoId: string, aCola = false): ResultadoEtapa {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado) return no(NO_CORRESPONDE);
  if (lavado.cobro) return no(PRIMERO_DESHACER_COBRO);
  if (aCola) return volverALaCola(e, lavado);
  const destino = etapaAnterior(lavado);
  if (destino === null) return no(NO_CORRESPONDE);
  const { local } = lavado;
  if (destino === "Lavando" && lugaresLibres(e, local) === 0) return no(SIN_LUGAR_LAVANDO);
  if (destino === "Secado" && secadoLibre(e, local) === 0) return no(SIN_LUGAR_SECADO);
  if (destino === "Detailing" && detailingLibre(e, local) === 0) return no(SIN_LUGAR_DETAILING);
  const vuelto: Lavado = { ...lavado, listo: null };
  delete vuelto.avisado;
  // A Lavando: deja el secado (vuelve a ocupar su lugar de lavado).
  if (destino === "Lavando") delete vuelto.secado;
  return { ok: true, estado: { ...e, lavados: e.lavados.map((l) => (l.id === lavadoId ? vuelto : l)) } };
}
