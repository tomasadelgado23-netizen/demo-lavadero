import { describe, expect, it } from "vitest";
import { cargarAuto, editarAgenda } from "./acciones";
import { agendaDelDia, turnoDe } from "./agenda";
import { crearSemilla } from "./semilla";
import type { Estado, LocalId } from "./tipos";
import { HOY, MANANA, a, base, juanEscribe, reservan, reservasDe } from "./pruebas/cupos";

/** Carga un auto con el reloj en `momento`. */
function llega(e: Estado, momento: number, local: LocalId, patente: string, telefono: string, nombre?: string) {
  const r = cargarAuto({ ...e, ahora: momento }, { patente, telefono, servicio: "tradicional", local, nombre });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
}

describe("ocupación de un turno (S2)", () => {
  it("cuenta las reservas y los autos sin reserva, y el que reservó y llega cuenta una sola vez", () => {
    const reservado = juanEscribe(reservan(base(), 2, 1, "mañana a las 10"), "mañana a las 10");
    expect(turnoDe(reservado, 2, MANANA, 10).ocupados).toBe(2);
    const conJuan = llega(reservado, a(MANANA, 10, 5), 2, "AB123CD", "3515550001");
    const conOtro = llega(conJuan, a(MANANA, 10, 20), 2, "AD456EF", "3515559999", "Pedro Nuevo");
    const turno = turnoDe(conOtro, 2, MANANA, 10);
    expect(turno).toMatchObject({ hora: 10, cupo: 3, ocupados: 3, sinReserva: 1 });
    expect(turno.reservas.map((r) => r.llego)).toEqual([false, true]);
    expect(turno.reservas[1]).toMatchObject({ clienteId: "juan", nombre: "Juan", llego: true });
  });

  it("la reserva queda «llegó» al cargar su auto ese día en ese local, no en el otro", () => {
    const reservado = juanEscribe(base(), "mañana a las 10");
    const enElOtro = llega(reservado, a(MANANA, 9, 50), 1, "AB123CD", "3515550001");
    expect(reservasDe(enElOtro, 2, "juan")[0].reserva?.llego).toBeUndefined();
    const enEste = llega(reservado, a(MANANA, 9, 50), 2, "AB123CD", "3515550001");
    expect(reservasDe(enEste, 2, "juan")[0].reserva?.llego).toBe(enEste.lavados.at(-1)?.id);
    // Llegó antes de su turno: ocupa el de su reserva, no el de las 9.
    expect(turnoDe(enEste, 2, MANANA, 9).ocupados).toBe(0);
    expect(turnoDe(enEste, 2, MANANA, 10).ocupados).toBe(1);
  });

  it("el que no vino libera el cupo cuando pasa su turno; el que llegó lo sigue ocupando", () => {
    const lleno = juanEscribe(reservan(base(), 2, 2, "mañana a las 10"), "mañana a las 10");
    const conJuan = llega(lleno, a(MANANA, 10, 5), 2, "AB123CD", "3515550001");
    expect(turnoDe({ ...conJuan, ahora: a(MANANA, 10, 59) }, 2, MANANA, 10).ocupados).toBe(3);
    const despues = turnoDe({ ...conJuan, ahora: a(MANANA, 11) }, 2, MANANA, 10);
    expect(despues.ocupados).toBe(1);
    expect(despues.reservas.filter((r) => !r.llego)).toHaveLength(2);
  });

  it("la agenda del día va turno por turno, de la apertura al cierre, y vacía si el local cierra ese día", () => {
    const e = juanEscribe(base(), "mañana a las 10");
    const agenda = agendaDelDia(e, 2, MANANA);
    expect(agenda.map((t) => t.hora)).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
    expect(agenda[1]).toMatchObject({ hora: 10, ocupados: 1, cupo: 3 });
    expect(agendaDelDia(e, 2, Date.UTC(2026, 11, 13))).toEqual([]);
  });

  it("la semilla trae reservas hoy, con un turno lleno en Local 2", () => {
    const e = crearSemilla(HOY);
    const llenos = agendaDelDia(e, 2, HOY).filter((t) => t.ocupados >= t.cupo && t.reservas.length > 0);
    expect(llenos.length).toBeGreaterThan(0);
    expect(agendaDelDia(e, 1, HOY).some((t) => t.reservas.length > 0)).toBe(true);
  });
});

describe("Ajustes → Agenda (S2)", () => {
  const e = base();

  it("guarda horario, días cerrados y autos por turno de un local, sin tocar el otro", () => {
    const r = editarAgenda(e, 1, { abre: "8", cierra: "20", cupo: "5", cerrados: [0, 1] });
    if (!r.ok) throw new Error("no guardó");
    expect(r.estado.locales[1].agenda).toEqual({ abre: 8, cierra: 20, cupo: 5, cerrados: [0, 1] });
    expect(r.estado.locales[2].agenda).toEqual(e.locales[2].agenda);
    expect(turnoDe(r.estado, 1, MANANA, 10).cupo).toBe(5);
  });

  it.each([
    [{ abre: "10", cierra: "9", cupo: "3", cerrados: [0] }, "horario", "Cierra después de abrir: poné horas de 0 a 24, por ejemplo de 9 a 19."],
    [{ abre: "9", cierra: "25", cupo: "3", cerrados: [0] }, "horario", "Cierra después de abrir: poné horas de 0 a 24, por ejemplo de 9 a 19."],
    [{ abre: "9.5", cierra: "19", cupo: "3", cerrados: [0] }, "horario", "Cierra después de abrir: poné horas de 0 a 24, por ejemplo de 9 a 19."],
    [{ abre: "9", cierra: "19", cupo: "0", cerrados: [0] }, "cupo", "Poné cuántos autos se lavan por turno, de 1 a 20."],
    [{ abre: "9", cierra: "19", cupo: "tres", cerrados: [0] }, "cupo", "Poné cuántos autos se lavan por turno, de 1 a 20."],
    [{ abre: "9", cierra: "19", cupo: "3", cerrados: [0, 1, 2, 3, 4, 5, 6] }, "cerrados", "Tiene que abrir al menos un día."],
  ])("rechaza %o y no cambia nada", (datos, campo, error) => {
    const r = editarAgenda(e, 2, datos);
    expect(r).toEqual({ ok: false, errores: { [campo]: error } });
    expect(e.locales[2].agenda).toEqual({ abre: 9, cierra: 19, cupo: 3, cerrados: [0] });
  });
});
