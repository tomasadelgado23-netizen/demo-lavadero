import { DIA, inicioDelDia } from "./formato";
import type { LocalId } from "./tipos";

/**
 * Entiende por reglas, sin LLM: en la reunión tiene que contestar siempre igual.
 * La regla de fondo es una sola: ANTE LA DUDA, "duda" (y lo atiende una persona).
 */
/** «venir»: quiere traer el auto, con el día y la hora si los dijo (minutos desde las 0). No se reserva (S13). */
export type IntencionCliente =
  | { tipo: "venir"; dia: number | null; minutos: number | null }
  | { tipo: "consulta"; temas: Tema[]; texto: string; objeto: string }
  | { tipo: "si" | "no" | "gracias" | "baja" | "saludo" | "duda" };

/** Lo que pregunta (T9). «hacen»: si hacen algo; `objeto` es lo que sigue al verbo, para buscarlo en el catálogo. */
export type Tema = "precios" | "hacen" | "horario" | "donde" | "pago" | "demora";
const TEMAS: [Tema, RegExp][] = [
  ["precios", /\b(precios?|tarifas?|cuesta|cuestan|vale|valen|servicios|cuanto (sale|salen|cobran|es|esta|estan))\b/],
  ["horario", /\b(horarios?|abren|abre|abiertos?|cierran|cierra|atienden|atiende|a que hora|hasta que hora|que dias)\b/],
  ["donde", /\b(donde|direccion|ubicacion|ubicados|como llego)\b/],
  ["pago", /\b(pagos?|pagar|aceptan|tarjetas?|transferencias?|efectivo|debito|credito|posnet)\b/],
  ["demora", /\b(tarda\w*|demora\w*|cuanto tiempo|dura|duran)\b/],
];
const HACEN = /\b(?:hacen|haces|tienen|tenes|ofrecen|limpian|lavan|incluye|incluyen|arreglan|reparan|pulen|sacan)\b(.*)$/;
/** Quejas y pedidos sobre algo que ya pasó: los atiende una persona aunque nombren un precio. */
const QUEJA = /\b(mal|problema|queja|reclamo|cobraron|cobro|pague|hice|devol\w*|roto|rompieron|rayaron|falta|cancel\w*|cambi\w*)\b/;
const SALUDO = /^(hola|buenas|buen dia|buenos dias|buenas tardes|buenas noches)( que tal)?$/;

export const normalizar = (texto: string) =>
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
/** Preguntas, quejas, negaciones y alternativas: no son un pedido claro. */
const CONFUSO =
  /\b(no|o|ni|que|como|donde|cual|cuanto|cuesta|sale|precio|abren|atienden|hacen|tienen|aceptan|hasta|noche|autos|raya|rayado|rayaron|mal|falta|problema|queja|reclamo|cancel\w*|cambi\w*|tarjeta|transferencia)\b/;

/** «quiero turno», «¿puedo ir…?», «¿tienen lugar?»: quiere venir aunque no diga cuándo. */
const VENIR = /\b(turnos?|reserv\w*|agend\w*|lugar|puedo (?:ir|pasar|llevar\w*|traer\w*)|voy|paso|lo llevo|lo traigo)\b/;

const HORA =
  /\b(?:a las? )?(\d{1,2})[:.](\d{2})(?: ?hs?)?\b|\ba las? (\d{1,2})( y media)?(?: ?hs?)?\b|\b(\d{1,2}) ?hs?\b/;
const SEMANA = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];

/**
 * El mensaje llega al WhatsApp de un local: ese es el local (S32). Si el cliente
 * nombra uno ("en el local 2"), se saca del texto y no cambia nada.
 */
export function interpretarCliente(entrada: string, ahora: number): IntencionCliente {
  let t = normalizar(entrada);
  if (BAJA.test(t)) return { tipo: "baja" };
  if (NO.test(t)) return { tipo: "no" };
  if (GRACIAS.test(t)) return { tipo: "gracias" };
  if (SI.test(t)) return { tipo: "si" };
  if (SALUDO.test(t)) return { tipo: "saludo" };
  // Sin negaciones ni quejas: «no puedo ir» o «cancelar el turno» los ve una persona.
  const venir = VENIR.test(t) && !/\b(no|ni)\b/.test(t) && !QUEJA.test(t);
  const consulta = consultaDe(t, venir);
  if (consulta) return consulta;
  if (t === "" || (CONFUSO.test(t) && !venir)) return { tipo: "duda" };

  // Cada dato que se reconoce se saca del texto; lo que sobra no puede tener números.
  let nombraLocal = false;
  const sacarLocal = () => {
    nombraLocal = true;
    return " ";
  };
  t = t.replace(/\blocal (?:1|2|uno|dos)\b/g, sacarLocal).replace(/\ben el (?:1|2|uno|dos)\b/g, sacarLocal);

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

  // "En el local 2" también es querer venir: el bot dice el horario de ese local.
  const nada = dias.size === 0 && !nombraLocal && minutos === null && !venir;
  if (nada || dias.size > 1 || /\d/.test(t)) return { tipo: "duda" };
  return { tipo: "venir", dia: [...dias][0] ?? null, minutos };
}

/** Precios, horario, dirección, pago o demora; si no, «¿hacen X?» («¿tienen lugar?» es querer venir). Una queja no es consulta. */
function consultaDe(t: string, venir: boolean): IntencionCliente | null {
  if (QUEJA.test(t)) return null;
  const temas = TEMAS.filter(([, regla]) => regla.test(t)).map(([tema]) => tema);
  const hacen = HACEN.exec(t);
  if (temas.length === 0 && hacen && !venir) return { tipo: "consulta", temas: ["hacen"], texto: t, objeto: hacen[1].trim() };
  return temas.length > 0 ? { tipo: "consulta", temas, texto: t, objeto: "" } : null;
}

/**
 * El local que nombra el cliente («en el local 2», «en el 1»), o `null`. El bot
 * lo respeta: si escribió al Local 1 preguntando por el 2, contesta con el 2 (S9).
 */
export function localNombrado(entrada: string): LocalId | null {
  const m = /\b(?:local|en el) (1|2|uno|dos)\b/.exec(normalizar(entrada));
  if (!m) return null;
  return m[1] === "1" || m[1] === "uno" ? 1 : 2;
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
