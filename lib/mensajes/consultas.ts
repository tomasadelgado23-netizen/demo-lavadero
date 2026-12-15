import { pesos } from "../formato";
import { DIRECCIONES, MEDIOS, nombreLocal, nombreMedio } from "../negocio";
import type { Adicional, Agenda, LocalId, Servicio } from "../tipos";

/**
 * Lo que contesta el bot a las consultas comunes (T9), con los datos del local
 * al que escribió. Cada respuesta termina invitando a reservar.
 */
export const TE_RESERVO = "¿Te reservo un turno?";
export const conInvitacion = (partes: string[]) => [...partes, TE_RESERVO].join("\n\n");

export const saludoBot = "¡Hola! Te puedo reservar un turno o contarte precios, horarios y dónde estamos. ¿Qué necesitás?";

const minuscula = (texto: string) => texto.charAt(0).toLowerCase() + texto.slice(1);
/** «a, b y c» */
const enLista = (cosas: string[]) => (cosas.length <= 1 ? cosas.join("") : `${cosas.slice(0, -1).join(", ")} y ${cosas.at(-1)}`);
const conPunto = (texto: string) => (/[.!?]$/.test(texto) ? texto : `${texto}.`);

/** «Premium, $58.000: butacas, cera…» o «Motor, $20.000: se suma a cualquier lavado.» */
function renglon(x: Servicio | Adicional) {
  const precio = `${x.nombre}, ${pesos(x.precio)}`;
  if (!("descripcion" in x)) return `${precio}: se suma a cualquier lavado.`;
  const descripcion = x.descripcion.trim();
  return descripcion ? `${precio}: ${conPunto(minuscula(descripcion))}` : `${precio}.`;
}
const renglones = (cosas: (Servicio | Adicional)[]) => cosas.map((x) => `• ${renglon(x)}`).join("\n");

/** Todos los lavados y adicionales que ofrece el local, con su precio. */
export function precios(local: LocalId, servicios: Servicio[], adicionales: Adicional[]) {
  const lavados = servicios.map((s) => `• ${s.nombre}: ${pesos(s.precio)}`).join("\n");
  const extras = adicionales.map((x) => `${minuscula(x.nombre)} ${pesos(x.precio)}`);
  return `Estos son los lavados de ${nombreLocal(local)}:\n${lavados}` + (extras.length > 0 ? `\n\nY se suman a cualquiera: ${enLista(extras)}.` : "");
}

/** Lo que nombró, con precio y qué incluye. */
export const detalle = (cosas: (Servicio | Adicional)[]) => (cosas.length === 1 ? renglon(cosas[0]) : renglones(cosas));

/** «¿Hacen X?» y X está en el catálogo. */
export const loHacemos = (cosas: (Servicio | Adicional)[]) => `Sí, lo hacemos:\n${renglones(cosas)}`;

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const LOS_DIAS = ["domingos", "lunes", "martes", "miércoles", "jueves", "viernes", "sábados"];
const SEMANA = [1, 2, 3, 4, 5, 6, 0];

/** «de lunes a sábado», «todos los días» o «los lunes y jueves». */
function diasQueAbre(cerrados: number[]) {
  const abiertos = SEMANA.filter((d) => !cerrados.includes(d));
  if (abiertos.length === 7) return "todos los días";
  const desde = SEMANA.indexOf(abiertos[0]);
  const seguidos = abiertos.every((d, k) => SEMANA[desde + k] === d);
  if (seguidos && abiertos.length >= 3) return `de ${DIAS[abiertos[0]]} a ${DIAS[abiertos[abiertos.length - 1]]}`;
  return `${abiertos.length === 1 ? "el" : "los"} ${enLista(abiertos.map((d) => (abiertos.length === 1 ? DIAS[d] : LOS_DIAS[d])))}`;
}

export function horario(local: LocalId, agenda: Agenda) {
  const cerrados = agenda.cerrados.toSorted((a, b) => a - b).map((d) => LOS_DIAS[d]);
  const cierra = cerrados.length > 0 ? ` Los ${enLista(cerrados)} cerramos.` : "";
  return `En ${nombreLocal(local)} atendemos ${diasQueAbre(agenda.cerrados)}, de ${agenda.abre} a ${agenda.cierra}.${cierra}`;
}

/** La dirección del local al que escribió primero, y la del otro. */
export const donde = (local: LocalId, otro: LocalId) =>
  `${nombreLocal(local)} está en ${DIRECCIONES[local]}. ${nombreLocal(otro)}, en ${DIRECCIONES[otro]}.`;

export const pago = `Aceptamos ${enLista(MEDIOS.map((m) => nombreMedio(m).toLowerCase()))}. Se paga al retirar el auto.`;

const tiempo = (minutos: number) => (minutos === 60 ? "una hora" : `unos ${minutos} minutos`);
/** Cuánto lleva un servicio, o todos. */
export function demora(servicios: { nombre: string; minutos: number }[], uno: boolean) {
  if (uno && servicios.length === 1) return `El ${servicios[0].nombre} lleva ${tiempo(servicios[0].minutos)}.`;
  return `Depende del lavado:\n${servicios.map((s) => `• ${s.nombre}: ${tiempo(s.minutos)}`).join("\n")}`;
}
