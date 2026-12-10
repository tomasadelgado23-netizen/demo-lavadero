import { DIA, inicioDelDia } from "./formato";
import type { LocalId, ReservaParcial } from "./tipos";

/**
 * Entiende por reglas, sin LLM: en la reunión tiene que contestar siempre igual.
 * La regla de fondo es una sola: ANTE LA DUDA, "duda" (y lo atiende una persona).
 */
export type IntencionCliente =
  | ({ tipo: "reserva" } & ReservaParcial)
  | { tipo: "si" | "no" | "gracias" | "baja" | "duda" };

const normalizar = (texto: string) =>
  texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[¡!¿?,;]|\.(?!\d)/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const BAJA = /\b(baja|no me (manden|mandes|escriban|escribas)|dejen de)\b/;
const NO = /^(no|ahora no|por ahora no|no por ahora)( muchas)?( gracias)?$/;
const GRACIAS = /^((genial|perfecto|buenisimo|joya|barbaro|ok|listo) )?(muchas |mil )?gracias$/;
const SI = /^(si|dale|ok|bueno|quiero|me interesa|genial|perfecto|de una|joya|👍)( (si|dale|quiero|me interesa|por favor))*$/;
/** Preguntas, quejas, negaciones y alternativas: no son una reserva clara. */
const CONFUSO =
  /\b(no|o|ni|que|como|donde|cual|cuanto|cuesta|sale|precio|abren|atienden|hacen|tienen|aceptan|hasta|noche|autos|raya|rayado|rayaron|mal|falta|problema|queja|reclamo|cancel\w*|cambi\w*|tarjeta|transferencia)\b/;

const HORA =
  /\b(?:a las? )?(\d{1,2})[:.](\d{2})(?: ?hs?)?\b|\ba las? (\d{1,2})( y media)?(?: ?hs?)?\b|\b(\d{1,2}) ?hs?\b/;
const SEMANA = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];

const aLocal = (t: string): LocalId => (t === "1" || t === "uno" ? 1 : 2);

export function interpretarCliente(entrada: string, ahora: number, esperaLocal: boolean): IntencionCliente {
  let t = normalizar(entrada);
  if (BAJA.test(t)) return { tipo: "baja" };
  if (NO.test(t)) return { tipo: "no" };
  if (GRACIAS.test(t)) return { tipo: "gracias" };
  if (SI.test(t)) return { tipo: "si" };
  if (t === "" || CONFUSO.test(t)) return { tipo: "duda" };

  // Cada dato que se reconoce se saca del texto; lo que sobra no puede tener números.
  const locales = new Set<LocalId>();
  const anotarLocal = (_: string, n: string) => {
    locales.add(aLocal(n));
    return " ";
  };
  t = t.replace(/\blocal (1|2|uno|dos)\b/g, anotarLocal).replace(/\ben el (1|2|uno|dos)\b/g, anotarLocal);
  if (esperaLocal) t = t.replace(/^(?:el )?(1|2|uno|dos)$/, anotarLocal);

  let minutos: number | null = null;
  const h = HORA.exec(t);
  if (h) {
    const horas = Number(h[1] ?? h[3] ?? h[5]);
    const min = h[4] ? 30 : Number(h[2] ?? 0);
    if (horas > 23 || min > 59) return { tipo: "duda" };
    // "a las 4" en un lavadero es a la tarde.
    minutos = (horas >= 1 && horas <= 7 ? horas + 12 : horas) * 60 + min;
    t = t.replace(h[0], " ");
  }
  t = t.replace(/\b(?:a|por|de|en) la (manana|tarde)\b/, (_, franja: string) => {
    minutos ??= franja === "manana" ? 10 * 60 : 16 * 60;
    return " ";
  });

  const hoy = inicioDelDia(ahora);
  const dias = new Set<number>();
  t = t.replace(/\bpasado manana\b/, () => (dias.add(hoy + 2 * DIA), " "));
  t = t.replace(/\bmanana\b/, () => (dias.add(hoy + DIA), " "));
  t = t.replace(/\bhoy\b/, () => (dias.add(hoy), " "));
  SEMANA.forEach((nombre, i) => {
    if (!new RegExp(`\\b${nombre}\\b`).test(t)) return;
    // El mismo día de la semana que hoy es el de la semana que viene.
    const faltan = (i - new Date(hoy).getUTCDay() + 7) % 7 || 7;
    dias.add(hoy + faltan * DIA);
  });

  const nada = dias.size === 0 && locales.size === 0 && minutos === null;
  if (nada || dias.size > 1 || locales.size > 1 || /\d/.test(t)) return { tipo: "duda" };
  return { tipo: "reserva", dia: [...dias][0] ?? null, minutos, local: [...locales][0] ?? null };
}

export type IntencionDueno = "facturacion" | "dormidos" | "caja" | "duda";

const OTRO_PERIODO =
  /\b(ayer|anteayer|semanas?|mes|meses|ano|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/;

/** Pocas preguntas (criterio 7 y S8). De otro período no contesta: no hay que inventar. */
export function interpretarDueno(entrada: string): IntencionDueno {
  const t = normalizar(entrada);
  if (/\b(no|sin) (vuelv|volv|vien|venir|vino)/.test(t) && /\b(un mes|30 dias|treinta dias)\b/.test(t)) {
    return "dormidos";
  }
  if (/\b(caja|efectivo|transferencias?|cierre)\b/.test(t)) return OTRO_PERIODO.test(t) ? "duda" : "caja";
  const habla = /\b(factur\w*|recaud\w*|hicimos|hice|vendi|vendimos)\b/.test(t);
  return habla && !OTRO_PERIODO.test(t) ? "facturacion" : "duda";
}
