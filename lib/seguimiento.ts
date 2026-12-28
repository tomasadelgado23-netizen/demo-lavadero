/**
 * Seguimiento de los que no vuelven. Cada cliente tiene su ritmo y pasa por
 * etapas que se cuentan desde su última visita: al día, atrasado (le llega un
 * recordatorio suave), para recontactar (el equipo decide) y perdido.
 * Cada local sigue a sus clientes con sus lavados, sus plazos y su WhatsApp
 * (S32); la espera entre mensajes de venta mira los dos: la persona es una.
 * Los días se cuentan desde la última visita a cualquiera de los dos: si lavó
 * en cualquier local, está al día (S36).
 */
export { anotarContacto, paraRecontactar, paraRecontactarEnTotal, pasadosDeRitmo, perdidos, puedeContactar, ritmoDe, seguimientoDe, seguimientos, tienePromo } from "./seguimiento/etapas";
export type { Etapa, Seguimiento } from "./seguimiento/etapas";
export { cortarEnLosDos, seguir, textoDelAviso } from "./seguimiento/seguir";
export { aprobarRecordatorio, escribirle, mandarAPerdidos, mandarPromoRecontacto, textoPerdidosParaTodos } from "./seguimiento/respuestas";
export { datosDelSeguimiento, editarSeguimiento, resultadoDelMes, type DatosSeguimiento, type ErroresSeguimiento, type Resultado } from "./seguimiento/ajustes";
