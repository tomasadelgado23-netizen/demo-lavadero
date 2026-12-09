import type { LocalId, ServicioId } from "./tipos";

/** Todo inventado (SPEC §3). Los precios son de ejemplo. */
export const NEGOCIO = "Lavadero Sierras";
export const LOCALES: readonly LocalId[] = [1, 2];
export const nombreLocal = (local: LocalId) => `Local ${local}`;

export const SERVICIOS: Record<ServicioId, { nombre: string; precio: number }> = {
  exterior: { nombre: "Lavado exterior", precio: 12000 },
  completo: { nombre: "Lavado completo", precio: 20000 },
  camioneta: { nombre: "Lavado de camioneta", precio: 25000 },
  encerado: { nombre: "Encerado", precio: 30000 },
};
export const SERVICIOS_EN_ORDEN = Object.keys(SERVICIOS) as ServicioId[];

export const DIAS_RECORDATORIO = 15;
export const DESCUENTO_RECORDATORIO = 15;
/** Dormido: más de estos días sin venir. */
export const DIAS_DORMIDO = 30;

/** Horario de atención, en minutos desde las 0 hs. */
export const ABRE = 9 * 60;
export const CIERRA = 19 * 60;
/** A esta hora le llega el reporte al dueño. */
export const HORA_REPORTE = 21 * 60;

export const precioCon = (servicio: ServicioId, descuento: number | null) =>
  Math.round((SERVICIOS[servicio].precio * (100 - (descuento ?? 0))) / 100);
