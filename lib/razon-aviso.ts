import type { Aviso } from "./tipos";

/** El auto del que habla el aviso; si no nombra ninguno, el primero del cliente. */
export const patenteDelAviso = (a: Aviso, autos: readonly string[]): string => autos.find((p) => a.texto.includes(p)) ?? autos[0] ?? "";

const QUIEN = /^(?:\S+ \([A-Z0-9]+\)|[A-Z0-9]+) (?=venía|no vuelve)/;
const PREGUNTA = /\.?\s*¿[^?]*\?$/;
const CERA = /hizo (.+?) al [A-Z0-9]+ hace (\d+ días)/;
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * Por qué está el aviso, en un renglón: su texto (`lib/mensajes`) sin el nombre,
 * la patente ni la pregunta, que en la fila ya son la chapa, el nombre y el botón.
 * Un texto que no reconoce queda entero.
 */
export function razonDelAviso({ tipo, texto }: Aviso): string {
  if (tipo === "baja") return /^\W*baja\W*$/i.test(texto) ? "Pidió no recibir más promos" : `Pidió no recibir más promos: «${texto}»`;
  if (tipo === "premium") {
    const cera = texto.match(CERA);
    return cera ? `Hizo ${cera[1]} hace ${cera[2]}` : texto;
  }
  return QUIEN.test(texto) ? mayuscula(texto.replace(QUIEN, "").replace(PREGUNTA, "")) : texto;
}
