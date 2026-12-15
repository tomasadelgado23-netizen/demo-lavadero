import { abreEseDia, dentroDelHorario, lugaresLibres, reservasDe, turnoDe, type Turno } from "./agenda";
import { buscarCliente, delLocal } from "./cambios";
import { clienteDeLaCarga, ultimosLavados } from "./consultas";
import { DIA, MINUTO, inicioDelDia } from "./formato";
import { nombreLocal } from "./negocio";
import type { Estado, LocalId } from "./tipos";

/**
 * La agenda de la semana de un local (S11): de lunes a domingo, cada turno con
 * una sola lectura. Se arma con `turnoDe` (S2): las mismas cuentas que usan el
 * bot, Mostrador y el cierre del día.
 */
export type EstadoTurno = "libre" | "completo" | "sobrecupo" | "paso";
export type Celda = Turno & { dia: number; estado: EstadoTurno; libres: number; ahora: boolean };
export type DiaDeLaSemana = { dia: number; abre: boolean; hoy: boolean; pasado: boolean; turnos: Celda[] };

const HORA = 60 * MINUTO;

/** El lunes (a las 0) de la semana de `t`. */
export const lunesDe = (t: number) => inicioDelDia(t) - ((new Date(t).getUTCDay() + 6) % 7) * DIA;

/** Ya terminó: el turno de las 17 pasa a las 18. El que está en curso todavía se reserva. */
export const yaPaso = (e: Estado, dia: number, hora: number) => dia + (hora + 1) * HORA <= e.ahora;

export function celdaDe(e: Estado, local: LocalId, dia: number, hora: number): Celda {
  const t = turnoDe(e, local, dia, hora);
  const estado: EstadoTurno = yaPaso(e, dia, hora)
    ? "paso"
    : t.ocupados > t.cupo ? "sobrecupo" : t.ocupados === t.cupo ? "completo" : "libre";
  const ahora = dia + hora * HORA <= e.ahora && !yaPaso(e, dia, hora);
  return { ...t, dia, estado, libres: estado === "paso" ? 0 : Math.max(0, t.cupo - t.ocupados), ahora };
}

/** Los turnos del día, de la apertura a la última hora. Vacío si ese día no abre. */
export function turnosDelDia(e: Estado, local: LocalId, dia: number): Celda[] {
  if (!abreEseDia(e, local, dia)) return [];
  const { abre, cierra } = delLocal(e, local).agenda;
  return Array.from({ length: Math.max(0, cierra - abre) }, (_, i) => celdaDe(e, local, dia, abre + i));
}

export function semanaDe(e: Estado, local: LocalId, lunes: number): DiaDeLaSemana[] {
  const hoy = inicioDelDia(e.ahora);
  const { cierra } = delLocal(e, local).agenda;
  return Array.from({ length: 7 }, (_, i) => {
    const dia = lunes + i * DIA;
    return { dia, abre: abreEseDia(e, local, dia), hoy: dia === hoy, pasado: yaPaso(e, dia, cierra - 1), turnos: turnosDelDia(e, local, dia) };
  });
}

/** Los turnos de ese día donde todavía entra una reserva: para ofrecer otra hora. */
export const turnosConLugar = (e: Estado, local: LocalId, dia: number) =>
  turnosDelDia(e, local, dia).filter((t) => t.estado === "libre");

/** Las `n` horas con lugar más cerca de `hora`, en orden: lo que se ofrece si ese turno está lleno. */
export const cercanasConLugar = (turnos: Celda[], hora: number, n = 3) =>
  turnos
    .filter((t) => t.estado === "libre" && t.hora !== hora)
    .sort((a, b) => Math.abs(a.hora - hora) - Math.abs(b.hora - hora) || a.hora - b.hora)
    .slice(0, n)
    .sort((a, b) => a.hora - b.hora);

/** Por qué no entra una reserva en ese turno, con las reglas del bot; `null` si entra. */
export function porQueNoSeReserva(e: Estado, local: LocalId, dia: number, hora: number): string | null {
  const { abre, cierra } = delLocal(e, local).agenda;
  if (!abreEseDia(e, local, dia)) return `Ese día ${nombreLocal(local)} no abre.`;
  if (!Number.isInteger(hora) || !dentroDelHorario(e, local, hora * 60)) {
    return `Fuera de horario: ${nombreLocal(local)} atiende de ${abre} a ${cierra}.`;
  }
  if (yaPaso(e, dia, hora)) return "Ese turno ya pasó.";
  if (lugaresLibres(e, local, dia, hora * 60) === 0) return "Ese turno ya está completo: elegí otra hora.";
  return null;
}

export type Persona = {
  avisoId: string;
  clienteId: string;
  nombre: string;
  telefono: string;
  patente: string;
  estado: "llego" | "falta" | "noVino";
  aMano: boolean;
  /** Solo las que están por venir: la que llegó o la de un turno que pasó, no. */
  cancelable: boolean;
};

/** Quién reservó ese turno, en el orden en que reservó. */
export function quienesVienen(e: Estado, local: LocalId, dia: number, hora: number): Persona[] {
  const paso = yaPaso(e, dia, hora);
  const ultimos = ultimosLavados(e, local);
  return reservasDe(e, local)
    .filter((a) => a.reserva.dia === dia && Math.floor(a.reserva.minutos / 60) === hora)
    .map((a) => {
      const c = buscarCliente(e, a.clienteId);
      const estado = a.reserva.llego ? "llego" : paso ? "noVino" : "falta";
      return {
        avisoId: a.id,
        clienteId: a.clienteId,
        nombre: c?.nombre ?? c?.telefono ?? "",
        telefono: c?.telefono ?? "",
        patente: ultimos.get(a.clienteId)?.patente ?? c?.autos[0] ?? "",
        estado,
        aMano: !!a.reserva.aMano,
        cancelable: estado === "falta",
      };
    });
}

/**
 * Al cargar un auto ahora en `local`: si su turno ya está completo, queda en
 * sobrecupo. No frena la carga (el que llega sin reserva es real), solo avisa.
 * El que tenía reserva hoy ahí ocupa su lugar: para él no hay aviso.
 */
export function avisoDeSobrecupo(e: Estado, local: LocalId, patente: string, telefono: string): string | null {
  const momento = e.ahora + MINUTO;
  const dia = inicioDelDia(momento);
  const minutos = Math.floor((momento - dia) / MINUTO);
  if (!abreEseDia(e, local, dia) || !dentroDelHorario(e, local, minutos)) return null;
  const cliente = patente.trim() || telefono.trim() ? clienteDeLaCarga(e, patente, telefono) : undefined;
  const tieneReserva = cliente && reservasDe(e, local).some((a) => a.clienteId === cliente.id && a.reserva.dia === dia && !a.reserva.llego);
  if (tieneReserva || lugaresLibres(e, local, dia, minutos) > 0) return null;
  return "Este turno ya está completo: queda en sobrecupo.";
}
