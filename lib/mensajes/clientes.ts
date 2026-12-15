import { MINUTO, diaCorto, hora, pesos } from "../formato";
import { nombreLocal, nombreTrabajo, servicioDe } from "../negocio";
import type { Catalogo, Cliente, Lavado, LocalId } from "../tipos";
import { BAJA, completar, hola, quien } from "./comun";

/** El aviso con el texto que eligió el dueño: cada marca se cambia por lo de este auto, con los nombres del catálogo de su local. */
export const autoListo = (c: Cliente, l: Lavado, plantilla: string, catalogo: Catalogo, negocio: string) =>
  completar(plantilla, {
    saludo: hola(c),
    negocio,
    patente: l.patente,
    local: nombreLocal(l.local),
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

/** Para el equipo: pasó el día de su reserva y no lavó en ese local. */
export const avisoNoVino = (c: Cliente, patente: string, dia: number, minutos: number) =>
  `${quien(c, patente)} había reservado para el ${cuando(dia, minutos)} y no vino.`;

/** Para el equipo, no para el cliente. */
export const ceraVencida = (c: Cliente, l: Lavado, dias: number, catalogo: Catalogo) =>
  `${c.nombre ?? "Este cliente"} hizo ${(servicioDe(catalogo, l.servicio)?.nombre ?? l.servicio).toLowerCase()} al ${l.patente} hace ${dias} días. ` +
  "La cera ya no protege: es buen momento para ofrecerle otro.";

export const ofertaPremium = (c: Cliente, patente: string) =>
  `${hola(c)} Ya pasaron dos meses del premium del ${patente} y la cera se va gastando. ` +
  "¿Querés que te reservemos otro? Decime qué día.\n\n" +
  BAJA;

export const reservaConfirmada = (dia: number, minutos: number, local: LocalId, descuento: number | null) =>
  `¡Listo! Te espero el ${cuando(dia, minutos)} en ${nombreLocal(local)}` +
  `${descuento ? `, con tu ${descuento}% de descuento` : ""}. 🙌`;

export const cuando = (dia: number, minutos: number) =>
  `${diaCorto(dia)} a las ${hora(dia + minutos * MINUTO)}`;

export const pedirDia = "¡Buenísimo! ¿Qué día te queda bien?";
export const cerradoAEsaHora = "A esa hora estamos cerrados: atendemos de 9 a 19. ¿Qué otro horario te sirve?";
export const yaPaso = "Ese horario ya pasó. ¿Qué otro día te queda bien?";
export const sumadoAPersona = "Se lo sumé al encargado. Te escribe por acá.";
export const paseAPersona = "Eso prefiero que te lo conteste alguien del lavadero. Ya le avisé, te escribe por acá.";
export const deNada = "¡Gracias a vos! Cualquier cosa, escribime por acá.";
export const otraVez = "Ningún problema. Cuando quieras volver, escribime por acá.";
export const bajaConfirmada = "Listo, no te mando más promos. Cuando traigas el auto te aviso igual que está listo.";
