import readXlsxFile from "read-excel-file/node";

import { filasDeHoja, type Fila } from "./planilla";

/*
 * Lo que `scripts/importar-planilla.ts` lee de la terminal y del archivo (S6).
 * `read-excel-file` es solo de desarrollo: esto no lo importa la app.
 */

export const USO = 'Uso: npx tsx scripts/importar-planilla.ts "<ruta.xlsx>" [--simular | --aplicar]';

/** Una ruta y, como mucho, `--simular` (lo de siempre) o `--aplicar`. Si no, tira el uso. */
export function leerArgumentos(args: string[]): { ruta: string; aplicar: boolean } {
  const rutas = args.filter((a) => !a.startsWith("--"));
  const opciones = args.filter((a) => a.startsWith("--"));
  if (rutas.length !== 1 || opciones.some((o) => o !== "--simular" && o !== "--aplicar") || opciones.length > 1) throw new Error(USO);
  return { ruta: rutas[0], aplicar: opciones[0] === "--aplicar" };
}

/** Las hojas de los días (BALANCE no es de autos y no se lee), con cada fila armada con su encabezado. */
export async function leerHojas(ruta: string): Promise<{ hojas: number; filas: Fila[] }> {
  const todas = await readXlsxFile(ruta);
  const delDia = todas.filter((h) => h.sheet.trim().toUpperCase() !== "BALANCE");
  return { hojas: delDia.length, filas: delDia.flatMap((h) => filasDeHoja(h.data)) };
}
