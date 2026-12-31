// ============================================================
// Pesos — leer un monto como lo escribe el encargado
// ============================================================
//
// Una sola regla para gastos, arqueo y precios. Antes se borraba todo lo que no fuera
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

/** Un precio (del catálogo o el total de un auto): como un monto, pero cero no vale. */
export function leerPrecio(texto: string): LecturaPesos {
  const lectura = leerPesos(texto);
  return lectura.ok && lectura.pesos === 0 ? { ok: false, error: "Poné el precio en pesos, por ejemplo 30.000." } : lectura;
}

export const ERROR_IMPORTE = `El precio va en pesos enteros, mayor que cero y hasta ${pesos(TOPE_PESOS)}.`;

/** Qué total escrito a mano entra en una carga o un cobro NUEVO (cola-y-carga, S4). Solo en `admitir`. */
export const importeInvalido = (importe: number | undefined): string | null =>
  importe === undefined || (Number.isInteger(importe) && importe > 0 && importe <= TOPE_PESOS) ? null : ERROR_IMPORTE;
