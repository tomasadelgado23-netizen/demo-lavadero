import type { Adicional, AjustesSeguimiento, Catalogo, CategoriaId, DatosLocal, Estado, ExtraId, Horario, Lavado, LocalId, MedioId, PagoSueldo, Servicio, ServicioId } from "./tipos";

/** Todo inventado (SPEC §3). Los precios son de ejemplo. El nombre con el que arranca; el dueño lo cambia en Ajustes → Mensajes. */
export const NEGOCIO = "Lavadero";
export const LOCALES: readonly LocalId[] = [1, 2];
/** Cómo se llama un local hasta que el dueño le pone nombre (Ajustes → Horario y lugares). */
export const nombreDeArranque = (local: LocalId) => `Local ${local}`;
/** El nombre de un local: el que le puso el dueño o, sin nombre, «Local N». */
export const nombreLocal = (e: { locales: Record<LocalId, Pick<DatosLocal, "nombre">> }, local: LocalId) =>
  e.locales[local].nombre ?? nombreDeArranque(local);
/** Lo que tarda cada servicio de arranque mientras el dueño no lo cambie. */
const MINUTOS_DE_ARRANQUE: Record<string, number> = { tradicional: 30, intermedio: 40, premium: 50, superPremium: 60 };
export const esDeArranque = (servicio: ServicioId) => Object.hasOwn(MINUTOS_DE_ARRANQUE, servicio);
/** Lo que tarda uno creado por el dueño si no le puso el suyo. */
export const MINUTOS_SIN_DATO = 45;
/** Cuánto tarda el lavado de un servicio: lo que puso el dueño en Ajustes → Servicios o, sin dato, lo de arranque. Lo usan la estimación y el cierre. */
export const minutosDeLavado = (catalogo: Catalogo, servicio: ServicioId) =>
  servicioDe(catalogo, servicio)?.minutos ?? (esDeArranque(servicio) ? MINUTOS_DE_ARRANQUE[servicio] : MINUTOS_SIN_DATO);

/**
 * Con lo que arranca cada local. Nombres y descripciones son los del dueño; los
 * precios son de referencia: el dueño pone los suyos en Ajustes. Los ids quedan
 * fijos: los usan los lavados, `CON_CERA` y el detailing.
 * Los adicionales se suman a cualquier servicio.
 */
export const CATALOGO_INICIAL: Catalogo = {
  servicios: [
    { id: "tradicional", nombre: "Tradicional", descripcion: "Carrocería e interior.", precio: 30000, activo: true },
    { id: "intermedio", nombre: "Intermedio", descripcion: "Lavado y butacas, o lavado y descontaminado de plásticos.", precio: 36000, activo: true },
    { id: "premium", nombre: "Premium", descripcion: "Butacas, cera en la chapa y descontaminado de plásticos.", precio: 58000, activo: true },
    { id: "superPremium", nombre: "Super premium", descripcion: "Todo el premium, más cielo raso y piso.", precio: 75000, activo: true },
    // Va a la pestaña Detailing: puede quedarse de 1 a 3 días (reunión 16/12, S3).
    { id: "detailing", nombre: "Detailing", descripcion: "Trabajo a fondo de 1 a 3 días: pulido, interior y protección.", precio: 180000, activo: true },
  ],
  extras: [
    { id: "motor", nombre: "Motor", precio: 20000, activo: true },
    { id: "chasis", nombre: "Chasis", precio: 25000, activo: true },
    { id: "optica", nombre: "Óptica", precio: 25000, activo: true },
    { id: "matafuego", nombre: "Recarga de matafuego", precio: 20000, activo: true },
  ],
};

export const servicioDe = (catalogo: Catalogo, id: ServicioId): Servicio | undefined => catalogo.servicios.find((s) => s.id === id);
export const adicionalDe = (catalogo: Catalogo, id: ExtraId): Adicional | undefined => catalogo.extras.find((x) => x.id === id);
/** Lo que se ofrece al cargar un auto en ese local, en su orden. */
export const serviciosOfrecidos = (catalogo: Catalogo) => catalogo.servicios.filter((s) => s.activo);
export const adicionalesOfrecidos = (catalogo: Catalogo) => catalogo.extras.filter((x) => x.activo);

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

/** En qué se gasta. «Personal» no son los sueldos, que van aparte (`Gasto.sueldo`). */
export const CATEGORIAS: Record<CategoriaId, { nombre: string }> = {
  insumos: { nombre: "Insumos" },
  personal: { nombre: "Personal" },
  servicios: { nombre: "Servicios" },
  otro: { nombre: "Otro" },
};
export const CATEGORIAS_EN_ORDEN = Object.keys(CATEGORIAS) as CategoriaId[];

/** Qué se le paga a un empleado (sueldos, S1), en el orden en que se muestra. */
export const PAGOS_SUELDO: Record<PagoSueldo, string> = { dia: "Día", semana: "Semana", extra: "Horas extra", adelanto: "Adelanto" };
export const PAGOS_EN_ORDEN = Object.keys(PAGOS_SUELDO) as PagoSueldo[];

/** Lo que dura la cera de un premium al arrancar (supuesto: el dueño dijo "dos, tres meses"). Se cambia en Ajustes. */
export const DIAS_CERA = 60;

/**
 * El aviso de auto listo, con las marcas que se completan con cada auto. El
 * dueño lo cambia en Ajustes; {patente} no se puede sacar. {negocio} es el nombre
 * de Ajustes: «por el Local 1 de Lavadero Sierras» se lee bien con cualquier nombre.
 */
export const AVISO_LISTO_ORIGINAL =
  "{saludo} 🚗 Tu auto {patente} ya está listo.\nPasalo a buscar por {negocio}, {local}.\n\n{trabajo}: {precio}";
/** Solo los de arranque, por su id: un servicio creado por el dueño nunca avisa de la cera (S37). */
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
  textoRecordatorio: "{saludo} Hace {dias} días que no pasás por {negocio}. Traelo cuando quieras: no hace falta turno.",
  textoPromo: "{saludo} Te extrañamos en {negocio}. Tu próximo lavado tiene {descuento}% de descuento. Vení cuando quieras, sin turno.",
};
/** Dormido: más de estos días sin venir. */
export const DIAS_DORMIDO = 30;

/** Con lo que arranca cada local (S13): de 9 a 19 y el domingo cerrado. `LUGARES_INICIAL` (3) es el de los datos de prueba; un negocio nuevo en el servidor arranca con `LUGARES_NEGOCIO_NUEVO`. */
export const HORARIO_INICIAL: Horario = { abre: 9, cierra: 19, cerrados: [0] };
export const LUGARES_INICIAL = 3;
/** Un negocio nuevo en el servidor: «cupos de lavado tienen cinco» (secado 4 y detailing 1, en `CUPOS_INICIALES`). */
export const LUGARES_NEGOCIO_NUEVO = 5;
/** Horario de arranque, en minutos desde las 0 hs: el gráfico de horas. Cada local guarda el suyo. */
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
  const lista =
    (servicioDe(catalogo, servicio)?.precio ?? 0) + extras.reduce((t, x) => t + (adicionalDe(catalogo, x)?.precio ?? 0), 0);
  const total = Math.round((lista * (100 - (descuento ?? 0))) / 100);
  return { lista, rebaja: lista - total, total };
}

/**
 * "Premium + motor + recarga de matafuego", con los nombres de hoy de ese
 * catálogo: aunque ya no se ofrezca, sigue ahí y se nombra.
 */
export const nombreTrabajo = (catalogo: Catalogo, servicio: ServicioId, extras: readonly ExtraId[]) =>
  [
    servicioDe(catalogo, servicio)?.nombre ?? servicio,
    ...extras.map((x) => (adicionalDe(catalogo, x)?.nombre ?? x).toLowerCase()),
  ].join(" + ");

/** El de lista para comparar al cobrar: el que calculó la app al cargarlo, con la promo, aunque se haya escrito otro a mano. */
export const precioDeLista = (l: Lavado) => l.precioCalculado ?? l.importe;

/** El trabajo de un lavado, con los nombres del local donde se hizo. */
export const trabajoDe = (e: Estado, l: Lavado) => nombreTrabajo(e.locales[l.local].catalogo, l.servicio, l.extras);
