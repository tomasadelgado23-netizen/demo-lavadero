import { describe, expect, it } from "vitest";
import { editarHorario } from "./acciones";
import { adelantarDias } from "./pruebas/adelantar";
import { MINUTO, inicioDelDia } from "./formato";
import { esperandoEn, lugaresOcupados } from "./lugares";
import { LOCALES } from "./negocio";
import { crearSemilla } from "./semilla";
import type { Estado, LocalId } from "./tipos";

/** Martes 8/12/2026. Los días que arma la demo respetan los lugares de cada local (S13, antes T9 con turnos). */
const HOY = Date.UTC(2026, 11, 8);

const conHorario = (e: Estado, local: LocalId, abre: string, lugares: string) => {
  const r = editarHorario(e, local, { abre, cierra: "19", cerrados: [0], lugares });
  if (!r.ok) throw new Error("no guardó");
  return r.estado;
};
/** Los momentos de hoy en que hubo más autos lavándose a la vez que lugares, como «1: 10:20 · 4/3». */
function demasiados(e: Estado) {
  const hoy = inicioDelDia(e.ahora);
  return LOCALES.flatMap((local) => {
    const lugares = e.locales[local].lugares;
    const deHoy = e.lavados.filter((l) => l.local === local && inicioDelDia(l.entro) === hoy);
    return deHoy.flatMap((x) => {
      const a = deHoy.filter((l) => l.entro <= x.entro && (l.listo ?? Infinity) > x.entro).length;
      return a > lugares ? [`${local}: ${(x.entro - hoy) / MINUTO} · ${a}/${lugares}`] : [];
    });
  });
}

describe("los datos de ejemplo respetan los lugares (S13)", () => {
  it("a las 17:30 de la semilla nadie espera y ningún local tiene más autos lavándose que lugares", () => {
    const e = crearSemilla(HOY);
    for (const local of LOCALES) {
      expect(lugaresOcupados(e, local)).toBeLessThanOrEqual(e.locales[local].lugares);
      expect(esperandoEn(e, local)).toEqual([]);
    }
    expect(demasiados(e)).toEqual([]);
  });

  it("«Pasar 15 días», dos veces seguidas, tampoco", () => {
    const una = adelantarDias(crearSemilla(HOY), 15);
    expect(demasiados(una)).toEqual([]);
    expect(demasiados(adelantarDias(una, 15))).toEqual([]);
  });

  it("con 1 lugar por local, los autos entran de a uno y el día no queda vacío", () => {
    const e = conHorario(conHorario(crearSemilla(HOY), 1, "9", "1"), 2, "9", "1");
    const una = adelantarDias(e, 15);
    expect(demasiados(una)).toEqual([]);
    const hoy = inicioDelDia(una.ahora);
    expect(LOCALES.map((l) => una.lavados.some((x) => x.local === l && inicioDelDia(x.entro) === hoy))).toEqual([true, true]);
  });

  it("nadie llega antes de que abra el local", () => {
    const e = adelantarDias(conHorario(crearSemilla(HOY), 1, "11", "3"), 15);
    const hoy = inicioDelDia(e.ahora);
    const deHoy = e.lavados.filter((l) => l.local === 1 && inicioDelDia(l.entro) === hoy);
    expect(deHoy.length).toBeGreaterThan(0);
    expect(deHoy.every((l) => l.entro >= hoy + 11 * 60 * MINUTO)).toBe(true);
    expect(deHoy.every((l) => l.entro <= e.ahora)).toBe(true);
  });
});
