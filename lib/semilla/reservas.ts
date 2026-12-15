import { DIA, MINUTO } from "../formato";
import { cuando } from "../mensajes";
import { AGENDA_INICIAL, nombreLocal } from "../negocio";
import type { Aviso, Lavado, LocalId } from "../tipos";

/**
 * Las reservas de hoy, para que la agenda no arranque vacía (S2): en Local 2 el
 * último que entró había reservado y llegó, y a las 18 el turno está lleno (el
 * bot ofrece Local 1); en Local 1, una a las 18. Los que reservan ya lavaron hoy
 * en su local: al adelantar el reloj, ninguna sale como «No vino». Ya vistas:
 * no suman a Notificaciones. Un domingo no hay: los locales cierran.
 */
export function reservasDeHoy(hoy: number, lavados: Lavado[]): Record<LocalId, Aviso[]> {
  if (AGENDA_INICIAL.cerrados.includes(new Date(hoy).getUTCDay())) return { 1: [], 2: [] };
  const deHoy = (local: LocalId) =>
    lavados.filter((l) => l.local === local && l.entro >= hoy && l.entro < hoy + DIA).sort((a, b) => a.entro - b.entro);
  const reserva = (local: LocalId, l: Lavado, minutos: number, llego: boolean, k: number): Aviso => ({
    id: `ar${local}-${l.id}`,
    clienteId: l.clienteId,
    tipo: "reserva",
    texto: `Viene el ${cuando(hoy, minutos)} a ${nombreLocal(local)}.`,
    reserva: { dia: hoy, minutos, revisada: false, ...(llego ? { llego: l.id } : {}) },
    // La pidió ayer a la noche, cada uno a su hora: el chat lo cuenta (S9).
    hora: hoy - DIA + (19 * 60 + 12 + k * 23) * MINUTO,
    resuelto: true,
  });
  const alas18 = 18 * 60;
  const dos = deHoy(2);
  const ultimo = dos.at(-1);
  const llego = ultimo ? [reserva(2, ultimo, Math.floor((ultimo.entro - hoy) / (60 * MINUTO)) * 60, true, 0)] : [];
  return {
    1: deHoy(1).slice(0, 1).map((l) => reserva(1, l, alas18, false, 2)),
    2: [...llego, ...dos.slice(0, AGENDA_INICIAL.cupo).map((l, k) => reserva(2, l, alas18, false, k + 1))],
  };
}
