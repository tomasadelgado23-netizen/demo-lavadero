import { cierreDelDia, resumenDelDia } from "./consultas";
import { reporte } from "./mensajes";
import { numerosDelResumen, type NumerosDelResumen } from "./mensajes/numeros";
import { paraRecontactarEnTotal } from "./seguimiento";
import type { Estado } from "./tipos";

export type { NumerosLocal } from "./mensajes/numeros";
export type ResumenEnNumeros = NumerosDelResumen & { texto: string };

/**
 * El resumen de las 21 de hoy, de los dos locales (S21): las cifras de la
 * tarjeta de Finanzas y el texto exacto del mensaje, de las mismas consultas
 * que usa el cierre del día. Así las dos vistas nunca dicen cosas distintas.
 */
export function resumenEnNumeros(e: Estado): ResumenEnNumeros {
  const r = resumenDelDia(e);
  const c = cierreDelDia(e);
  const recontactar = paraRecontactarEnTotal(e);
  return { ...numerosDelResumen(r, e.ahora, recontactar, c), texto: reporte(r, e.ahora, recontactar, c, e) };
}
