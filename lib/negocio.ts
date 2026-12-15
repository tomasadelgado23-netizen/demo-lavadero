import type { AjustesSeguimiento, Catalogo, CategoriaId, ExtraId, LocalId, MedioId, ServicioId } from "./tipos";

/** Todo inventado (SPEC §3). Los precios son de ejemplo. */
export const NEGOCIO = "Lavadero";
export const LOCALES: readonly LocalId[] = [1, 2];
export const nombreLocal = (local: LocalId) => `Local ${local}`;
/** Cada local tiene su WhatsApp (S32): el mensaje llega al número de un local. Inventados. */
export const TELEFONOS_LOCAL: Record<LocalId, string> = { 1: "351 555-0101", 2: "351 555-0202" };

/** Los nombres son los del dueño y quedan fijos; descripción y precio están en `Estado.catalogo`. */
export const SERVICIOS: Record<ServicioId, { nombre: string }> = {
  tradicional: { nombre: "Tradicional" },
  intermedio: { nombre: "Intermedio" },
  premium: { nombre: "Premium" },
  superPremium: { nombre: "Super premium" },
};
export const SERVICIOS_EN_ORDEN = Object.keys(SERVICIOS) as ServicioId[];

/** Se suman a cualquier servicio. */
export const EXTRAS: Record<ExtraId, { nombre: string }> = {
  motor: { nombre: "Motor" },
  chasis: { nombre: "Chasis" },
  optica: { nombre: "Óptica" },
  detailing: { nombre: "Detailing" },
  matafuego: { nombre: "Recarga de matafuego" },
};
export const EXTRAS_EN_ORDEN = Object.keys(EXTRAS) as ExtraId[];

/** Con lo que arranca la demo. Las descripciones son las del dueño; los precios, inventados. */
export const CATALOGO_INICIAL: Catalogo = {
  servicios: {
    tradicional: { descripcion: "Carrocería e interior.", precio: 30000 },
    intermedio: { descripcion: "Lavado y butacas, o lavado y descontaminado de plásticos.", precio: 36000 },
    premium: { descripcion: "Butacas, cera en la chapa y descontaminado de plásticos.", precio: 58000 },
    superPremium: { descripcion: "Todo el premium, más cielo raso y piso.", precio: 75000 },
  },
  extras: {
    motor: { precio: 20000 },
    chasis: { precio: 25000 },
    optica: { precio: 25000 },
    detailing: { precio: 60000 },
    matafuego: { precio: 20000 },
  },
};

/**
 * Cómo paga el cliente. Fijos e iguales en los dos locales: no importa desde qué
 * banco transfiere (S34). Efectivo primero; solo el efectivo entra y sale de la caja.
 */
const NOMBRES_MEDIO: Record<MedioId, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  credito: "Crédito",
  debito: "Débito",
};
export const EFECTIVO: MedioId = "efectivo";
export const MEDIOS = Object.keys(NOMBRES_MEDIO) as MedioId[];
export const esMedio = (medio: string): medio is MedioId => Object.hasOwn(NOMBRES_MEDIO, medio);
export const nombreMedio = (medio: MedioId) => NOMBRES_MEDIO[medio];

/** En qué se gasta. "Personal" y no "Sueldos": los sueldos no están en la demo. */
export const CATEGORIAS: Record<CategoriaId, { nombre: string }> = {
  insumos: { nombre: "Insumos" },
  personal: { nombre: "Personal" },
  servicios: { nombre: "Servicios" },
  otro: { nombre: "Otro" },
};
export const CATEGORIAS_EN_ORDEN = Object.keys(CATEGORIAS) as CategoriaId[];

/** Lo que adelanta el reloj el botón de la demo. */
export const DIAS_SALTO = 15;
/** Lo que dura la cera de un premium al arrancar (supuesto: el dueño dijo "dos, tres meses"). Se cambia en Ajustes. */
export const DIAS_CERA = 60;

/**
 * El aviso de auto listo, con las marcas que se completan con cada auto. El
 * dueño lo cambia en Ajustes; {patente} no se puede sacar.
 */
export const AVISO_LISTO_ORIGINAL =
  `{saludo} 🚗 Tu auto {patente} ya está listo.\nPasalo a buscar por ${NEGOCIO}, {local}.\n\n{trabajo}: {precio}`;
export const CON_CERA: readonly ServicioId[] = ["premium", "superPremium"];
/** La promo que manda el equipo al recontactar, y la que va a los perdidos. */
export const DESCUENTO_RECONTACTO = 15;

/** Supuestos de arranque del seguimiento; el dueño los cambia en Ajustes. */
export const SEGUIMIENTO_INICIAL: AjustesSeguimiento = {
  diasPrimeraVez: 14,
  diasRecontactar: 15,
  diasPerdido: 90,
  diasEntreMensajes: 7,
  automatico: true,
  textoRecordatorio: `{saludo} Hace {dias} días que no pasás por ${NEGOCIO}. ¿Te reservo un lugar? Decime qué día.`,
  textoPromo: `{saludo} Te extrañamos en ${NEGOCIO}. Tu próximo lavado tiene {descuento}% de descuento. ¿Qué día te reservo?`,
};
/** Dormido: más de estos días sin venir. */
export const DIAS_DORMIDO = 30;

/** Horario de atención, en minutos desde las 0 hs. */
export const ABRE = 9 * 60;
export const CIERRA = 19 * 60;
/** A esta hora le llega el reporte al dueño. */
export const HORA_REPORTE = 21 * 60;

/** Servicio más adicionales, con el descuento prometido sobre el total. */
export function precioCon(catalogo: Catalogo, servicio: ServicioId, extras: readonly ExtraId[], descuento: number | null) {
  return desglose(catalogo, servicio, extras, descuento).total;
}

/**
 * Precio de lista, lo que descuenta la promo y el total. La rebaja se saca del
 * total redondeado, no al revés: así lista menos rebaja da el total peso por
 * peso, y el encargado puede sumar lo que ve en la pantalla.
 */
export function desglose(catalogo: Catalogo, servicio: ServicioId, extras: readonly ExtraId[], descuento: number | null) {
  const lista = catalogo.servicios[servicio].precio + extras.reduce((t, x) => t + catalogo.extras[x].precio, 0);
  const total = Math.round((lista * (100 - (descuento ?? 0))) / 100);
  return { lista, rebaja: lista - total, total };
}

/** "Premium + motor + recarga de matafuego". */
export const nombreTrabajo = (servicio: ServicioId, extras: readonly ExtraId[]) =>
  [SERVICIOS[servicio].nombre, ...extras.map((x) => EXTRAS[x].nombre.toLowerCase())].join(" + ");
