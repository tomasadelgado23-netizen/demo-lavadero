import { cambiarLocal, delLocal } from "./cambios";
import { DIA, MINUTO, inicioDelDia } from "./formato";
import { LOCALES } from "./negocio";
import type { Aviso, Estado, LocalId } from "./tipos";

/**
 * Los cupos de cada local (S2, `odd/tasks/cupos.md`). Un turno es una hora de un
 * día en un local. Lo ocupan sus reservas y los autos que entraron en esa hora
 * sin reserva: el cupo es cuánta gente hay para lavar. El que reservó y llegó
 * cuenta una vez, en el turno de su reserva. El que no vino lo libera cuando
 * pasa su turno.
 */
export type Turno = {
  hora: number;
  cupo: number;
  ocupados: number;
  /** Autos que entraron en esa hora y no venían de una reserva. */
  sinReserva: number;
  reservas: { avisoId: string; clienteId: string; nombre: string; llego: boolean }[];
};

export type ConReserva = Aviso & { reserva: NonNullable<Aviso["reserva"]> };
/** Las reservas que siguen en pie en ese local: las canceladas no ocupan lugar (S11). */
export const reservasDe = (e: Estado, local: LocalId) =>
  delLocal(e, local).avisos.filter((a): a is ConReserva => a.tipo === "reserva" && !!a.reserva && !a.reserva.cancelada);

/** Si el local abre ese día (`dia` a las 0). */
export const abreEseDia = (e: Estado, local: LocalId, dia: number) =>
  !delLocal(e, local).agenda.cerrados.includes(new Date(dia).getUTCDay());

/** Si la hora (en minutos) cae dentro del horario del local. */
export const dentroDelHorario = (e: Estado, local: LocalId, minutos: number) => {
  const { abre, cierra } = delLocal(e, local).agenda;
  return minutos >= abre * 60 && minutos < cierra * 60;
};

export function turnoDe(e: Estado, local: LocalId, dia: number, hora: number): Turno {
  const todas = reservasDe(e, local);
  const llegaron = new Set(todas.flatMap((a) => (a.reserva.llego ? [a.reserva.llego] : [])));
  const delTurno = todas.filter((a) => a.reserva.dia === dia && Math.floor(a.reserva.minutos / 60) === hora);
  const termino = dia + (hora + 1) * 60 * MINUTO <= e.ahora;
  const sinReserva = e.lavados.filter(
    (l) => l.local === local && inicioDelDia(l.entro) === dia && Math.floor((l.entro - dia) / (60 * MINUTO)) === hora && !llegaron.has(l.id),
  ).length;
  const reservas = delTurno.map((a) => {
    const c = e.clientes.find((x) => x.id === a.clienteId);
    return { avisoId: a.id, clienteId: a.clienteId, nombre: c?.nombre?.split(" ")[0] ?? c?.autos[0] ?? "", llego: !!a.reserva.llego };
  });
  // Pasado su turno, el que no vino ya no ocupa lugar.
  const activas = reservas.filter((r) => r.llego || !termino).length;
  return { hora, cupo: delLocal(e, local).agenda.cupo, ocupados: activas + sinReserva, sinReserva, reservas };
}

/** Cuántos lugares quedan en el turno de esa hora; 0 si ese día o a esa hora el local está cerrado. */
export function lugaresLibres(e: Estado, local: LocalId, dia: number, minutos: number) {
  if (!abreEseDia(e, local, dia) || !dentroDelHorario(e, local, minutos)) return 0;
  const t = turnoDe(e, local, dia, Math.floor(minutos / 60));
  return Math.max(0, t.cupo - t.ocupados);
}

/** Los turnos del día, de la apertura al cierre. Vacía si ese día el local no abre. */
export function agendaDelDia(e: Estado, local: LocalId, dia = inicioDelDia(e.ahora)): Turno[] {
  if (!abreEseDia(e, local, dia)) return [];
  const { abre, cierra } = delLocal(e, local).agenda;
  return Array.from({ length: Math.max(0, cierra - abre) }, (_, i) => turnoDe(e, local, dia, abre + i));
}

/** El primer turno con lugar después del de `minutos`, ese día o en los próximos 14 que el local abra. */
export function proximoLibre(e: Estado, local: LocalId, dia: number, minutos: number): { dia: number; minutos: number } | null {
  const { abre, cierra } = delLocal(e, local).agenda;
  for (let d = dia; d < dia + 15 * DIA; d += DIA) {
    const desde = d === dia ? Math.floor(minutos / 60) + 1 : abre;
    for (let h = Math.max(desde, abre); h < cierra; h++) {
      const libre = d + h * 60 * MINUTO > e.ahora && lugaresLibres(e, local, d, h * 60) > 0;
      if (libre) return { dia: d, minutos: h * 60 };
    }
  }
  return null;
}

/** El otro local: el bot lo ofrece si el pedido está lleno. */
export const otroLocal = (local: LocalId): LocalId => LOCALES.find((l) => l !== local) ?? local;

/**
 * El cliente llegó: su auto se cargó hoy en `local`. Si tenía reserva para hoy
 * ahí, queda «llegó» y su auto ocupa el lugar de la reserva, no uno más.
 */
export function marcarLlegada(e: Estado, local: LocalId, clienteId: string, lavadoId: string): Estado {
  const hoy = inicioDelDia(e.ahora);
  const suya = reservasDe(e, local)
    .filter((a) => a.clienteId === clienteId && a.reserva.dia === hoy && !a.reserva.llego)
    .sort((x, y) => x.reserva.minutos - y.reserva.minutos)[0];
  if (!suya) return e;
  return cambiarLocal(e, local, (d) => ({
    avisos: d.avisos.map((a) => (a.id === suya.id ? { ...a, reserva: { ...suya.reserva, llego: lavadoId } } : a)),
  }));
}
