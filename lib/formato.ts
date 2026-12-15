/**
 * El reloj de la demo es hora de pared guardada como si fuera UTC. Por eso todo
 * se formatea con `timeZone: "UTC"`: así da lo mismo en cualquier máquina.
 */
export const MINUTO = 60_000;
export const DIA = 86_400_000;

export const inicioDelDia = (t: number) => Math.floor(t / DIA) * DIA;
/** Días de calendario entre dos momentos, sin importar la hora. */
export const diasEntre = (desde: number, hasta: number) =>
  (inicioDelDia(hasta) - inicioDelDia(desde)) / DIA;
export const minutosDelDia = (t: number) => Math.floor((t - inicioDelDia(t)) / MINUTO);

const numero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
/** "-$5.000" si los gastos superan al efectivo. */
export const pesos = (monto: number) => `${monto < 0 ? "-" : ""}$${numero.format(Math.abs(monto))}`;

const fmt = (opciones: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("es-AR", { ...opciones, timeZone: "UTC" });
const fHora = fmt({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const fSemana = fmt({ weekday: "long" });

export const hora = (t: number) => fHora.format(t);
/** "jueves" */
export const diaSemana = (t: number) => fSemana.format(t);
const fLarga = fmt({ weekday: "long", day: "numeric", month: "long" });
/** "jueves 10 de diciembre" */
export const fechaLarga = (t: number) => fLarga.format(t).replace(",", "");
/** "sábado 26/12" */
export const diaCorto = (t: number) => {
  const d = new Date(t);
  return `${fSemana.format(t)} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
};

/** "hoy", "ayer", "hace 12 días" */
export function haceCuanto(desde: number, ahora: number): string {
  const dias = diasEntre(desde, ahora);
  if (dias <= 0) return "hoy";
  return dias === 1 ? "ayer" : `hace ${dias} días`;
}

/** Cuándo fue el último mensaje, como en la lista de WhatsApp: «17:12», «ayer», «jueves» o «28/11». */
export function cuandoFue(t: number, ahora: number): string {
  const dias = diasEntre(t, ahora);
  if (dias <= 0) return hora(t);
  if (dias === 1) return "ayer";
  const d = new Date(t);
  return dias < 7 ? diaSemana(t) : `${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
}

/** Lo que se ve como una letra: un emoji con tono de piel o una familia (ZWJ) cuenta como uno. */
const letras = (texto: string) => Array.from(new Intl.Segmenter("es", { granularity: "grapheme" }).segment(texto), (s) => s.segment);
/** Cuántas letras se ven, con cada emoji como una. */
export const cuantasLetras = (texto: string) => letras(texto).length;

/**
 * Corta en `max` unidades de texto (lo mismo que cuenta `maxLength`) sin partir
 * un emoji: `slice` puede dejar medio par sustituto, que WhatsApp muestra como �.
 */
export function recortar(texto: string, max: number): string {
  if (texto.length <= max) return texto;
  let corto = "";
  for (const letra of letras(texto)) {
    if (corto.length + letra.length > max) break;
    corto += letra;
  }
  return corto;
}

/** Hoy a las 0 hs en Córdoba, como hora de pared. */
export function hoyEnCordoba(real: Date): number {
  const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Cordoba" }).format(real);
  return Date.parse(`${iso}T00:00:00Z`);
}
