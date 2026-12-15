import { diaCorto } from "../formato";
import { nombreLocal } from "../negocio";
import type { LocalId } from "../tipos";

/** Los textos de los cupos (S2): turnos de 1 hora, el cupo de cada local y lo que el bot ofrece si está lleno. */

/** «10» o «10:30»: como lo dice la gente. */
export const horaDicha = (minutos: number) =>
  minutos % 60 === 0 ? String(minutos / 60) : `${Math.floor(minutos / 60)}:${String(minutos % 60).padStart(2, "0")}`;

export const fueraDeHorario = (abre: number, cierra: number) =>
  `A esa hora estamos cerrados: atendemos de ${abre} a ${cierra}. ¿Qué otro horario te sirve?`;

export const diaCerrado = (dia: number) => `El ${diaCorto(dia)} estamos cerrados. ¿Qué otro día te queda bien?`;

/** El turno está lleno y el otro local tiene lugar a la misma hora. */
export const ofrecerOtroLocal = (minutos: number, lleno: LocalId, otro: LocalId) =>
  `A las ${horaDicha(minutos)} ya estamos completos en ${nombreLocal(lleno)}. ` +
  `En ${nombreLocal(otro)} hay lugar a las ${horaDicha(minutos)}, ¿te sirve?`;

/** Los dos locales están llenos: el próximo turno libre del suyo. Si es otro día, se nombra. */
export function ofrecerOtroTurno(minutos: number, lleno: LocalId, otro: LocalId, mismoDia: boolean, dia: number, libre: number) {
  const cuando = mismoDia ? `a las ${horaDicha(libre)}` : `el ${diaCorto(dia)} a las ${horaDicha(libre)}`;
  return `A las ${horaDicha(minutos)} ya estamos completos en ${nombreLocal(lleno)} y en ${nombreLocal(otro)}. ¿Te sirve ${cuando}?`;
}

/** Para el equipo, en el aviso de la reserva: cuánto lugar queda en ese turno después de esta. */
export const lugaresQuedan = (quedan: number, minutos: number) => {
  const turno = `a las ${Math.floor(minutos / 60)}`;
  if (quedan <= 0) return `Con esta, ${turno} no quedan lugares.`;
  return quedan === 1 ? `Queda 1 lugar ${turno}.` : `Quedan ${quedan} lugares ${turno}.`;
};

/** «escribió al WhatsApp de Local 2»: reservó en el otro local porque el suyo estaba lleno. */
export const desdeOtroWhatsApp = (local: LocalId) => ` (escribió al WhatsApp de ${nombreLocal(local)})`;

/** No hay lugar en dos semanas: lo atiende una persona. */
export const sinLugarCerca = "Esos días estamos completos. Ya le avisé al encargado, te escribe por acá.";
