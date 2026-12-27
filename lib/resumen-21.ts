import { cierreDelDia, resumenDelDia } from "./consultas";
import { reporte } from "./mensajes";
import { numerosDelResumen, type NumerosDelResumen } from "./mensajes/numeros";
import { paraRecontactarEnTotal } from "./seguimiento";
import type { Estado } from "./tipos";

export type ResumenEnNumeros = NumerosDelResumen & { texto: string };

/**
 * El resumen de hoy, de los dos locales (S21): las cifras y el texto exacto que
 * manda «Mandar resumen por WhatsApp» en Finanzas, de las mismas consultas que
 * usa el cierre del día.
 */
export function resumenEnNumeros(e: Estado): ResumenEnNumeros {
  const r = resumenDelDia(e);
  const c = cierreDelDia(e);
  const recontactar = paraRecontactarEnTotal(e);
  return { ...numerosDelResumen(r, e.ahora, recontactar, c), texto: reporte(r, e.ahora, recontactar, c, e) };
}
