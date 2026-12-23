import { MINUTO, hora, inicioDelDia } from "./formato";
import { deLocal, estadoDe, type EstadoLavado } from "./lugares";
import { normalizarPatente } from "./patente";
import type { Estado, Lavado, LocalId } from "./tipos";

/**
 * Hora de salida y modelo (reunión 16/12, S5 y S6). El modelo es opcional; la
 * hora, obligatoria para las cargas nuevas (`faltaHora` en `lib/estimacion.ts`,
 * en la aceptación: lo guardado sin hora se sigue reaplicando). La hora de
 * salida ordena la fila de espera y la vista «Por salida»; el modelo es como el
 * equipo reconoce los autos.
 */
export const ERROR_SALIDA = "La hora de salida tiene que ser como 18:30.";
export const MAX_MODELO = 30;
export const ERROR_MODELO = `El modelo va corto: hasta ${MAX_MODELO} letras.`;

/** «18:30» o «9:05» → el momento de ese día. Vacía: `null`. Mal escrita: `NaN`. */
export function leerSalida(texto: string, dia: number): number | null {
  const t = texto.trim();
  if (t === "") return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(t);
  const h = m ? Number(m[1]) : NaN;
  const min = m ? Number(m[2]) : NaN;
  return h <= 23 && min <= 59 ? inicioDelDia(dia) + (h * 60 + min) * MINUTO : NaN;
}

/** «  Fiat   Mobi » → «Fiat Mobi». Vacío: `null`. Demasiado largo: `undefined`. */
export function leerModelo(texto: string): string | null | undefined {
  const t = texto.trim().replace(/\s+/g, " ");
  if (t === "") return null;
  return t.length > MAX_MODELO ? undefined : t;
}

export const estaAtrasado = (l: Lavado, ahora: number) => l.salida !== undefined && l.salida < ahora;

/** «sale 18:30», «sale 18:30 · atrasado», o `null` sin hora. */
export const textoSalida = (l: Lavado, ahora: number) =>
  l.salida === undefined ? null : `sale ${hora(l.salida)}${estaAtrasado(l, ahora) ? " · atrasado" : ""}`;

export type EnLaFila = { lavado: Lavado; etapa: EstadoLavado; atrasado: boolean };

/** Los que siguen adentro (esperando, lavando o en secado), del que se retira antes al que más tarde; sin hora, al final y por llegada. */
export const porSalida = (e: Estado, local: LocalId): EnLaFila[] =>
  deLocal(e, local)
    .filter((l) => l.listo === null)
    .sort((a, b) => (a.salida ?? Infinity) - (b.salida ?? Infinity) || a.entro - b.entro)
    .map((lavado) => ({ lavado, etapa: estadoDe(lavado), atrasado: estaAtrasado(lavado, e.ahora) }));

const sinAcentos = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Los autos adentro del local con esa patente o ese modelo (un pedazo alcanza), por orden de llegada. Sin texto, todos. */
export function buscarAdentro(e: Estado, local: LocalId, texto: string): Lavado[] {
  const adentro = deLocal(e, local).filter((l) => l.listo === null).sort((a, b) => a.entro - b.entro);
  const patente = normalizarPatente(texto);
  const modelo = sinAcentos(texto);
  if (modelo === "") return adentro;
  return adentro.filter((l) => l.patente.includes(patente) || (l.modelo !== undefined && sinAcentos(l.modelo).includes(modelo)));
}
