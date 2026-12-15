import { diaCorto } from "../formato";
import { NEGOCIO, nombreLocal } from "../negocio";
import type { Cliente, LocalId } from "../tipos";
import { BAJA, hola } from "./comun";

/** Las promos del armador. Todas ofrecen algo: llevan la baja. */
export const promoSegundoAuto = (c: Cliente, descuento: number) =>
  `${hola(c)} En ${NEGOCIO}, si traés otro auto el mismo día, el segundo auto sale con ${descuento}% de descuento. 🚗🚗\n\n${BAJA}`;

export const promoCadaN = (c: Cliente, cada: number, descuento: number, faltan: number) =>
  `${hola(c)} En ${NEGOCIO}, cada ${cada} lavados, uno sale con ${descuento}% de descuento. ` +
  `${faltan === 1 ? "¡El próximo es el tuyo!" : `Te faltan ${faltan}.`}\n\n${BAJA}`;

export const promoUnDia = (c: Cliente, dia: number, descuento: number) =>
  `${hola(c)} El ${diaCorto(dia)}, todos los lavados en ${NEGOCIO} tienen ${descuento}% de descuento. ¿Te reservo un horario?\n\n${BAJA}`;

/** Sale por el WhatsApp de un local: lo invita a ese local. */
export const traeTuAuto = (c: Cliente, local: LocalId) =>
  `${hola(c)} ¿Cómo anda el auto? Te esperamos en ${NEGOCIO}, ${nombreLocal(local)}, de 9 a 19. ¿Te reservo un horario?\n\n${BAJA}`;

/** Lo que escribió el dueño, con {saludo} completo. Lleva la baja: es un mensaje a toda la base. */
export const libre = (c: Cliente, texto: string) => `${texto.replaceAll("{saludo}", hola(c))}\n\n${BAJA}`;
