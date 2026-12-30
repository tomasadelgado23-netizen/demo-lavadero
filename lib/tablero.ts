import { diaDeDetailing, textoDias } from "./detailing";
import { enlaceDemora, listoDe, semaforo } from "./estimacion";
import { MINUTO, diaMes, diasEntre, haceCuanto, hora, horaConDia } from "./formato";
import { empezoA, estadoDe } from "./lugares";
import type { Estado, Lavado } from "./tipos";

/* Cómo se muestran los autos en Inicio y Detailing. Solo presentación: el orden en que entran es de `lugares.ts`. */

/** Por hora de salida; sin hora, al final y por llegada. No cambia la lista que recibe. */
export const ordenarPorSalida = (lavados: Lavado[]) =>
  lavados.toSorted((a, b) => (a.salida ?? Infinity) - (b.salida ?? Infinity) || a.entro - b.entro);

export type Semaforo = "sale" | "justo" | "noLlega";
export type HoraDeSalida = { hora: string; /** «del 26/12», solo si es de otro día (QA total, S7). */ dia: string | null; semaforo: Semaforo; /** El color, en palabras: «sale 17:00, no llega». */ enPalabras: string };

/** La hora de salida y si llega. `null` sin hora. */
export function horaDeSalida(e: Estado, l: Lavado): HoraDeSalida | null {
  if (l.salida === undefined) return null;
  const listo = l.listo === null ? listoDe(e, l) : null;
  const s = listo === null ? null : semaforo(l.salida, listo, l.horaCalculada);
  const dia = diasEntre(l.salida, e.ahora) === 0 ? null : `del ${diaMes(l.salida)}`;
  const h = { hora: hora(l.salida), dia };
  const sale = `sale ${h.hora}${dia ? ` ${dia}` : ""}`;
  if (s === "noLlega") return { ...h, semaforo: "noLlega", enPalabras: `${sale}, no llega` };
  if (s === "justo") return { ...h, semaforo: "justo", enPalabras: `${sale}, justo` };
  return { ...h, semaforo: "sale", enPalabras: sale };
}

/** Con «No llega», el WhatsApp que avisa a qué hora va a estar. Si llega, o sin a quién mandarlo, `null`. */
export function enlaceDeDemora(e: Estado, l: Lavado): string | null {
  const listo = listoDe(e, l);
  return listo !== null && horaDeSalida(e, l)?.semaforo === "noLlega" ? enlaceDemora(e, { lavado: l, listo }) : null;
}

/** En Detailing, los días que lleva; en su cola, cuándo llegó. */
export const diasEnDetailing = (l: Lavado, ahora: number) =>
  estadoDe(l) === "esperando" ? `Llegó ${haceCuanto(l.entro, ahora)}` : textoDias(diaDeDetailing(l, ahora));

/** «Listo el 8/12», solo si quedó de otro día. */
export const listoDeOtroDia = (l: Lavado, ahora: number) =>
  l.listo !== null && diasEntre(l.listo, ahora) !== 0 ? `Listo el ${diaMes(l.listo)}` : null;

/** Lo secundario, en el `title`: «Entró 10:05, lavando desde 10:25. Espera en el local.» */
export function detalleDeLlegada(l: Lavado, ahora: number): string {
  const etapa = estadoDe(l);
  const empezo = empezoA(l);
  const desde = l.secado !== undefined ? `, a secado ${horaConDia(l.secado, ahora)}` : etapa !== "esperando" && !l.detailing && Math.floor(empezo / MINUTO) !== Math.floor(l.entro / MINUTO) ? `, lavando desde ${horaConDia(empezo, ahora)}` : "";
  return `Entró ${horaConDia(l.entro, ahora)}${desde}.${l.esperaEnLocal ? " Espera en el local." : ""}`;
}

const FRASE: Record<Semaforo, string> = { sale: "Sale", justo: "Justo a las", noLlega: "No llega a las" };

/** El renglón de la hora en el detalle: «No llega a las 17:00. Va a estar 17:20.» */
export function textoDeLaHora(e: Estado, l: Lavado): string {
  if (l.listo !== null) return `Listo ${horaConDia(l.listo, e.ahora)}, ${l.avisado === false ? "sin avisar" : "avisado"}.`;
  const h = horaDeSalida(e, l);
  const listo = listoDe(e, l);
  return [
    h ? `${FRASE[h.semaforo]} ${h.hora}${h.dia ? ` ${h.dia}` : ""}.` : "",
    l.detailing ? `Entró ${horaConDia(l.entro, e.ahora)}.` : "",
    listo === null ? "" : `Va a estar ${hora(listo)}.`,
    l.esperaEnLocal ? "Espera en el local." : "",
  ].filter(Boolean).join(" ");
}
