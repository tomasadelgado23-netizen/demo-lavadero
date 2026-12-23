import { describe, expect, it } from "vitest";
import { cargarAuto } from "./acciones";
import { autosPorHora } from "./consultas";
import { DIA, diaSemana, fechaLarga, inicioDelDia } from "./formato";
import { ABRE } from "./negocio";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado, LocalId } from "./tipos";
import { secarYListo } from "./pruebas/listo";

const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);

/** Los terminados de hoy de un local en esa hora, contados a mano. */
const contarAMano = (e: Estado, local: LocalId, h: number) => {
  const desde = inicioDelDia(e.ahora) + h * 3_600_000;
  return e.lavados.filter((l) => l.local === local && l.listo !== null && l.listo >= desde && l.listo < desde + 3_600_000)
    .length;
};

describe("autosPorHora (S12)", () => {
  it("cuenta los terminados de hoy de cada local, hora por hora, desde que abre hasta la hora del reloj", () => {
    const e = nuevo();
    for (const local of [1, 2] as const) {
      const horas = autosPorHora(e, local);
      expect(horas[0].hora).toBe(ABRE / 60);
      expect(horas.at(-1)?.hora).toBe(Math.floor((e.ahora - inicioDelDia(e.ahora)) / 3_600_000));
      for (const { hora, autos } of horas) expect(autos).toBe(contarAMano(e, local, hora));
    }
  });

  it("el auto que se termina en la reunión suma en su hora y en su local", () => {
    const e = nuevo();
    const r = cargarAuto(e, { patente: "AB123CD", telefono: "3515551234", servicio: "premium", local: 2, nombre: "Rita Benítez" });
    if (!r.ok) throw new Error("no cargó");
    const lavado = r.estado.lavados.at(-1) as Lavado;
    const antes = autosPorHora(r.estado, 2).at(-1)?.autos ?? 0;
    expect(autosPorHora(secarYListo(r.estado, lavado.id), 2).at(-1)?.autos).toBe(antes + 1);
  });

  it("un auto que se está lavando no cuenta", () => {
    const e = nuevo();
    const r = cargarAuto(e, { patente: "AB123CD", telefono: "3515551234", servicio: "premium", local: 1, nombre: "Rita Benítez" });
    if (!r.ok) throw new Error("no cargó");
    expect(autosPorHora(r.estado, 1)).toEqual(autosPorHora(e, 1));
  });

  it("los de otro día no cuentan", () => {
    const e = nuevo();
    const ayer = { ...e, ahora: e.ahora - DIA };
    const total = (x: Estado) => autosPorHora(x, 1).reduce((t, h) => t + h.autos, 0);
    expect(total(ayer)).toBe(
      e.lavados.filter((l) => l.local === 1 && l.listo !== null && l.listo >= HOY - DIA && l.listo <= ayer.ahora).length,
    );
  });
});

describe("fechaLarga y diaSemana (S12)", () => {
  it("nombra el día del reloj de la demo, sin importar la zona de la máquina", () => {
    expect(fechaLarga(Date.UTC(2026, 11, 10, 23, 30))).toBe("jueves 10 de diciembre");
    expect(diaSemana(Date.UTC(2026, 11, 3, 0, 5))).toBe("jueves");
  });
});
