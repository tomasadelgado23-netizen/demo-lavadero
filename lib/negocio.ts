import type { CategoriaId, ExtraId, LocalId, MedioId, ServicioId } from "./tipos";

/** Todo inventado (SPEC §3). Los precios son de ejemplo. */
export const NEGOCIO = "Lavadero Sierras";
export const LOCALES: readonly LocalId[] = [1, 2];
export const nombreLocal = (local: LocalId) => `Local ${local}`;

export const SERVICIOS: Record<ServicioId, { nombre: string; precio: number }> = {
  tradicional: { nombre: "Tradicional", precio: 30000 },
  intermedio: { nombre: "Intermedio", precio: 36000 },
  premium: { nombre: "Premium", precio: 58000 },
  superPremium: { nombre: "Super premium", precio: 75000 },
};
export const SERVICIOS_EN_ORDEN = Object.keys(SERVICIOS) as ServicioId[];

/** Se suman a cualquier servicio. */
export const EXTRAS: Record<ExtraId, { nombre: string; precio: number }> = {
  motor: { nombre: "Motor", precio: 20000 },
  chasis: { nombre: "Chasis", precio: 25000 },
  matafuego: { nombre: "Recarga de matafuego", precio: 20000 },
};
export const EXTRAS_EN_ORDEN = Object.keys(EXTRAS) as ExtraId[];

/** Cómo paga el cliente. Las cuentas son de ejemplo. */
export const MEDIOS: Record<MedioId, { nombre: string }> = {
  efectivo: { nombre: "Efectivo" },
  nacion: { nombre: "Banco Nación" },
  bancor: { nombre: "Bancor" },
  mercadoPago: { nombre: "Mercado Pago" },
};
export const MEDIOS_EN_ORDEN = Object.keys(MEDIOS) as MedioId[];

/** En qué se gasta. "Personal" y no "Sueldos": los sueldos no están en la demo. */
export const CATEGORIAS: Record<CategoriaId, { nombre: string }> = {
  insumos: { nombre: "Insumos" },
  personal: { nombre: "Personal" },
  servicios: { nombre: "Servicios" },
  otro: { nombre: "Otro" },
};
export const CATEGORIAS_EN_ORDEN = Object.keys(CATEGORIAS) as CategoriaId[];

export const DIAS_RECORDATORIO = 15;
/** Lo que dura la cera de un premium (supuesto: el dueño dijo "dos, tres meses"). */
export const DIAS_CERA = 60;
export const CON_CERA: readonly ServicioId[] = ["premium", "superPremium"];
export const DESCUENTO_RECORDATORIO = 15;
/** Dormido: más de estos días sin venir. */
export const DIAS_DORMIDO = 30;

/** Horario de atención, en minutos desde las 0 hs. */
export const ABRE = 9 * 60;
export const CIERRA = 19 * 60;
/** A esta hora le llega el reporte al dueño. */
export const HORA_REPORTE = 21 * 60;

/** Servicio más adicionales, con el descuento prometido sobre el total. */
export function precioCon(servicio: ServicioId, extras: readonly ExtraId[], descuento: number | null) {
  const lista = SERVICIOS[servicio].precio + extras.reduce((t, x) => t + EXTRAS[x].precio, 0);
  return Math.round((lista * (100 - (descuento ?? 0))) / 100);
}

/** "Premium + motor + recarga de matafuego". */
export const nombreTrabajo = (servicio: ServicioId, extras: readonly ExtraId[]) =>
  [SERVICIOS[servicio].nombre, ...extras.map((x) => EXTRAS[x].nombre.toLowerCase())].join(" + ");
