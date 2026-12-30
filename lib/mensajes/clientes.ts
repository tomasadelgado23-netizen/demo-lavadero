import { pesos } from "../formato";
import { nombreTrabajo, servicioDe } from "../negocio";
import type { Catalogo, Cliente, Lavado } from "../tipos";
import { BAJA, completar, hola, quien } from "./comun";

/** El aviso con el texto que eligió el dueño: cada marca se cambia por lo de este auto, con los nombres del catálogo de su local. `local`: el nombre del local. */
export const autoListo = (c: Cliente, l: Lavado, plantilla: string, catalogo: Catalogo, negocio: string, local: string) =>
  completar(plantilla, datosDeAutoListo(c, l, catalogo, negocio, local));

/** Lo que va en cada marca del aviso de auto listo. */
export const datosDeAutoListo = (c: Cliente, l: Lavado, catalogo: Catalogo, negocio: string, local: string) => ({
  saludo: hola(c),
  negocio,
  patente: l.patente,
  local,
  trabajo: nombreTrabajo(catalogo, l.servicio, l.extras),
  precio: pesos(l.importe),
});

/** El recordatorio suave del seguimiento, con el texto del dueño. Sin descuento. */
export const recordatorio = (c: Cliente, plantilla: string, dias: number, patente: string, negocio: string) =>
  `${completar(plantilla, { saludo: hola(c), dias: String(dias), patente, negocio })}\n\n${BAJA}`;

/** La promo para el que no vuelve, con el texto del dueño. */
export const promoRecontacto = (c: Cliente, plantilla: string, descuento: number, negocio: string) =>
  `${completar(plantilla, { saludo: hola(c), descuento: String(descuento), negocio })}\n\n${BAJA}`;

export const avisoRecordatorio = (c: Cliente, patente: string, dias: number, ritmo: number) =>
  `${quien(c, patente)} venía cada ${ritmo} días y hace ${dias} que no viene. ¿Le mandás el recordatorio?`;

export const avisoRecontactar = (c: Cliente, patente: string, dias: number, ritmo: number) =>
  `${quien(c, patente)} no vuelve hace ${dias} días, venía cada ${ritmo}. ¿Lo recontactás?`;

/** Para el equipo, no para el cliente. */
export const ceraVencida = (c: Cliente, l: Lavado, dias: number, catalogo: Catalogo) =>
  `${c.nombre ?? "Este cliente"} hizo ${(servicioDe(catalogo, l.servicio)?.nombre ?? l.servicio).toLowerCase()} al ${l.patente} hace ${dias} días. ` +
  "La cera ya no protege: es buen momento para ofrecerle otro.";

const MESES = ["un mes", "dos meses", "tres meses", "cuatro meses", "cinco meses", "seis meses", "siete meses", "ocho meses", "nueve meses", "diez meses", "once meses", "un año"];
/** «pasó un mes», «pasaron dos meses», «pasaron 45 días»: los días de la cera que puso el dueño (QA total, S18). */
function pasaron(dias: number) {
  const meses = dias % 30 === 0 ? MESES[dias / 30 - 1] : undefined;
  return `${meses?.startsWith("un ") ? "pasó" : "pasaron"} ${meses ?? `${dias} días`}`;
}

export const ofertaPremium = (c: Cliente, patente: string, diasCera: number) =>
  `${hola(c)} Ya ${pasaron(diasCera)} del premium del ${patente} y la cera se va gastando. ` +
  "Si querés otro, traelo cuando quieras: no hace falta turno.\n\n" +
  BAJA;
