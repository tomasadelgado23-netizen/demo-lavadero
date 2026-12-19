import { diaCorto } from "../formato";
import { nombreLocal } from "../negocio";
import type { Cliente, Horario, LocalId } from "../tipos";
import { BAJA, hola } from "./comun";

/** Las promos del armador, con el nombre del negocio de Ajustes. Todas ofrecen algo: llevan la baja. */
export const promoSegundoAuto = (c: Cliente, descuento: number, negocio: string) =>
  `${hola(c)} En ${negocio}, si traés otro auto el mismo día, el segundo auto sale con ${descuento}% de descuento. 🚗🚗\n\n${BAJA}`;

/** `faltan`: cuántos lavados le faltan a este cliente; `null` en el mensaje para todos (no lo dice). */
export const promoCadaN = (c: Cliente, cada: number, descuento: number, faltan: number | null, negocio: string) =>
  `${hola(c)} En ${negocio}, cada ${cada} lavados, uno sale con ${descuento}% de descuento.` +
  `${faltan === null ? "" : faltan === 1 ? " ¡El próximo es el tuyo!" : ` Te faltan ${faltan}.`}\n\n${BAJA}`;

export const promoUnDia = (c: Cliente, dia: number, descuento: number, negocio: string) =>
  `${hola(c)} El ${diaCorto(dia)}, todos los lavados en ${negocio} tienen ${descuento}% de descuento. Vení cuando quieras, sin turno.\n\n${BAJA}`;

/** Sale por el WhatsApp de un local: lo invita a ese local. */
export const traeTuAuto = (c: Cliente, local: LocalId, negocio: string, horario: Pick<Horario, "abre" | "cierra">) =>
  `${hola(c)} ¿Cómo anda el auto? Te esperamos en ${negocio}, ${nombreLocal(local)}, de ${horario.abre} a ${horario.cierra}. Vení cuando quieras, sin turno.\n\n${BAJA}`;

/** Lo que escribió el dueño, con {saludo} completo. Lleva la baja: es un mensaje a toda la base. */
export const libre = (c: Cliente, texto: string) => `${texto.replaceAll("{saludo}", hola(c))}\n\n${BAJA}`;
