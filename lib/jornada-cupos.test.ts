import { describe, expect, it } from "vitest";
import { adelantarDias, editarAgenda } from "./acciones";
import { agendaDelDia } from "./agenda";
import { MINUTO, inicioDelDia } from "./formato";
import { crearSemilla } from "./semilla";
import type { Estado, LocalId } from "./tipos";
import { reservan } from "./pruebas/cupos";

/** Martes 8/12/2026. Los días que arma «Pasar 15 días» respetan la agenda de cada local (T9). */
const HOY = Date.UTC(2026, 11, 8);
const LOCALES: LocalId[] = [1, 2];

const conAgenda = (e: Estado, local: LocalId, abre: string, cupo: string) => {
  const r = editarAgenda(e, local, { abre, cierra: "19", cupo, cerrados: [0] });
  if (!r.ok) throw new Error("no guardó");
  return r.estado;
};
/** Los turnos de hoy con más autos que lugares, como «10 · 4/3». */
const sobrecupos = (e: Estado) =>
  LOCALES.flatMap((l) => agendaDelDia(e, l).filter((t) => t.ocupados > t.cupo).map((t) => `${l}: ${t.hora} · ${t.ocupados}/${t.cupo}`));
const sinReservaHoy = (e: Estado, local: LocalId) => agendaDelDia(e, local).reduce((n, t) => n + t.sinReserva, 0);

describe("«Pasar 15 días» no deja turnos en sobrecupo", () => {
  it("con la agenda de arranque, dos veces seguidas", () => {
    const una = adelantarDias(crearSemilla(HOY), 15);
    const dos = adelantarDias(una, 15);
    expect(sobrecupos(una)).toEqual([]);
    expect(sobrecupos(dos)).toEqual([]);
  });

  it("con 1 auto por turno, los que llegan sin reserva pasan al próximo turno libre o no vienen", () => {
    const e = conAgenda(conAgenda(crearSemilla(HOY), 1, "9", "1"), 2, "9", "1");
    const una = adelantarDias(e, 15);
    const dos = adelantarDias(una, 15);
    expect(sobrecupos(una)).toEqual([]);
    expect(sobrecupos(dos)).toEqual([]);
    // El día sigue teniendo autos: no se vacía.
    expect(LOCALES.map((l) => sinReservaHoy(una, l) > 0)).toEqual([true, true]);
  });

  it("las reservas de ese día ocupan su lugar antes que los que llegan sin reserva", () => {
    const vispera = adelantarDias(crearSemilla(HOY), 14);
    const conReservas = reservan(vispera, 1, 3, "mañana a las 12");
    const dia = adelantarDias(conReservas, 1);
    const turno = agendaDelDia(dia, 1).find((t) => t.hora === 12);
    // A las 17:30 el turno de las 12 ya pasó: lo que importa es que no entró nadie sin reserva.
    expect(turno?.reservas).toHaveLength(3);
    expect(turno?.sinReserva).toBe(0);
    expect(sobrecupos(dia)).toEqual([]);
  });

  it("nadie llega antes de que abra el local", () => {
    const e = adelantarDias(conAgenda(crearSemilla(HOY), 1, "11", "3"), 15);
    const hoy = inicioDelDia(e.ahora);
    const deHoy = e.lavados.filter((l) => l.local === 1 && inicioDelDia(l.entro) === hoy);
    expect(deHoy.length).toBeGreaterThan(0);
    expect(deHoy.every((l) => l.entro >= hoy + 11 * 60 * MINUTO)).toBe(true);
    expect(deHoy.every((l) => l.entro <= e.ahora)).toBe(true);
  });
});
