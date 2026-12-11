// ============================================================
// Pesos — leer un monto como lo escribe el encargado
// ============================================================
//
// Una sola regla para gastos y arqueo. Antes se borraba todo lo que no fuera
// dígito: "1500,50" quedaba en $150.050 y "-2000" en $2.000. Acá un texto
// raro no se adivina: se rechaza con un mensaje que dice cómo escribirlo.
// La plata es en pesos enteros: los centavos no existen en esta demo.

import { pesos } from "./formato";

/** Más que esto en un gasto o en una caja contada es un error de tipeo. */
export const TOPE_PESOS = 10_000_000;

export type LecturaPesos = { ok: true; pesos: number } | { ok: false; error: string };

// "12500", "12.500", "$ 12.500", con ",00" opcional al final.
const MONTO = /^\$?\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/;

export function leerPesos(texto: string): LecturaPesos {
  const limpio = texto.trim();
  if (limpio.startsWith("-")) return { ok: false, error: "El monto no puede ser negativo." };
  const partes = MONTO.exec(limpio);
  if (!partes) return { ok: false, error: "Poné el monto en pesos, por ejemplo 12.500." };
  if (partes[2] && Number(partes[2]) !== 0) return { ok: false, error: "Poné el monto sin centavos, por ejemplo 1500." };
  const monto = Number(partes[1].replaceAll(".", ""));
  if (monto > TOPE_PESOS) return { ok: false, error: `Es demasiado: el máximo es ${pesos(TOPE_PESOS)}.` };
  return { ok: true, pesos: monto };
}
