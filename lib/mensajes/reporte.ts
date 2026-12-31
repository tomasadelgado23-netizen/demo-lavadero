import type { Cierre, Resumen } from "../consultas";
import { diaCorto, pesos } from "../formato";
import { nombreLocal } from "../negocio";
import type { Estado } from "../tipos";
import { autos } from "./comun";
import { numerosDelResumen, type NumerosLocal } from "./numeros";

/** "Local 1: $52.000 en caja · faltan $2.000 (faltó cambio)". */
const lineaCaja = (l: NumerosLocal, nombre: string) => [`${nombre}: ${pesos(l.enCaja)} en caja`, ...l.caja].join(" · ");

/**
 * El resumen de las 21 (S7), para leer en el celular sin scrollear: el total de
 * los dos, una línea por local, la caja en una línea por local y el detalle solo
 * del local que tiene algo raro. Si no hay nada raro, el detalle está en Finanzas.
 * `recontactar`: los avisos del seguimiento que el equipo tiene abiertos.
 * Las cifras salen de `numerosDelResumen`, las mismas que muestra Finanzas (S21).
 * `e`: de donde salen los nombres de los locales.
 */
export function reporte(r: Resumen, ahora: number, recontactar: number, c: Cierre, e: Pick<Estado, "locales">): string {
  const n = numerosDelResumen(r, ahora, recontactar, c);
  const hayRaro = n.locales.some((l) => l.detalle !== null);
  return [
    // Antes de las 21 el día no cerró: el dueño lo puede mirar a media tarde (QA 23/12, S7).
    `${n.salio ? "Así cerró" : "Así va"} el ${diaCorto(ahora)}: *${pesos(n.total)} · ${autos(n.autos)}* (${n.comparacion})`,
    // Lo lavado que todavía no se pagó: Finanzas cuenta como ingreso solo lo cobrado.
    ...(n.porCobrar > 0 ? [`Cobrado ${pesos(n.cobrado)} · falta cobrar ${pesos(n.porCobrar)}`] : []),
    ...n.locales.map((l) => `${nombreLocal(e, l.local)}: ${pesos(l.total)} · ${autos(l.autos)}${l.variacion ? ` (${l.variacion})` : ""}`),
    "",
    "*Caja*, efectivo sin el fondo:",
    ...n.locales.flatMap((l) => [lineaCaja(l, nombreLocal(e, l.local)), ...(l.detalle ? [`↳ ${l.detalle}`] : [])]),
    // Los gastos conjuntos no son de ningún local (S33).
    ...(n.conjuntos > 0 ? [`Gastos conjuntos: ${pesos(n.conjuntos)} (no salen de ninguna caja)`] : []),
    ...(n.sueldos > 0 ? [`Sueldos: ${pesos(n.sueldos)}`] : []),
    ...(recontactar > 0 ? [paraRecontactar(recontactar)] : []),
    ...(hayRaro ? [] : ["Detalle en Finanzas."]),
  ].join("\n");
}

export const paraRecontactar = (n: number) =>
  n === 1 ? "Hoy hay 1 cliente para recontactar." : `Hoy hay ${n} clientes para recontactar.`;
