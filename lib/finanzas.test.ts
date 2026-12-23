import { describe, expect, it } from "vitest";
import { cargarAuto, cargarGasto, cobrar } from "./acciones";
import { cierreDelDia, clientesDormidos } from "./consultas";
import { finanzas, inicioDelPeriodo, type Periodo } from "./finanzas";
import { DIA, inicioDelDia } from "./formato";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado, LocalId } from "./tipos";
import { secarYListo } from "./pruebas/listo";

// Martes 8 de diciembre de 2026: la semana arranca el lunes 7 y el mes, el 1.
const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);

/** Lo mismo, sumado a mano desde los lavados y los gastos. */
function aMano(e: Estado, local: LocalId | "ambos", desde: number) {
  const delLocal = (l: { local: LocalId | "ambos" }) => local === "ambos" || l.local === local;
  const ingresos = e.lavados
    .filter((l) => delLocal(l) && l.cobro && l.cobro.hora >= desde && l.cobro.hora <= e.ahora)
    .reduce((t, l) => t + l.importe, 0);
  const gastos = e.gastos.filter((g) => delLocal(g) && g.hora >= desde && g.hora <= e.ahora).reduce((t, g) => t + g.monto, 0);
  return { ingresos, gastos, ganancia: ingresos - gastos };
}

describe("períodos (S21)", () => {
  it("hoy arranca a las 0, la semana el lunes y el mes el día 1", () => {
    const e = nuevo();
    expect(inicioDelPeriodo(e.ahora, "hoy")).toBe(HOY);
    expect(inicioDelPeriodo(e.ahora, "semana")).toBe(Date.UTC(2026, 11, 7));
    expect(inicioDelPeriodo(e.ahora, "mes")).toBe(Date.UTC(2026, 11, 1));
    // Un domingo, la semana arrancó el lunes anterior.
    expect(inicioDelPeriodo(Date.UTC(2026, 11, 13, 12), "semana")).toBe(Date.UTC(2026, 11, 7));
  });
});

describe("finanzas (S21)", () => {
  it.each([1, 2, "ambos"] as const)("hoy, local %s: da peso por peso lo mismo que Caja", (local) => {
    const e = nuevo();
    const cierre = cierreDelDia(e);
    const caja = local === "ambos" ? cierre : cierre.locales[local - 1];
    const f = finanzas(e, local, "hoy");
    expect(f.ingresos).toBe(caja.cobrado);
    expect(f.gastos).toBe(caja.gastos);
    expect(f.ganancia).toBe(caja.cobrado - caja.gastos);
  });

  it.each([
    [1, "semana"],
    [2, "mes"],
    ["ambos", "semana"],
    ["ambos", "mes"],
  ] as const)("local %s, %s: ingresos menos gastos, desde el inicio del período", (local, periodo: Periodo) => {
    const e = nuevo();
    const f = finanzas(e, local, periodo);
    expect(f).toMatchObject(aMano(e, local, inicioDelPeriodo(e.ahora, periodo)));
  });

  it("dice cuánto de lo terminado en el período falta cobrar: facturado menos ingresos", () => {
    const e = nuevo();
    const cierre = cierreDelDia(e);
    expect(finanzas(e, "ambos", "hoy").porCobrar).toBe(cierre.porCobrar);
    expect(finanzas(e, 1, "hoy").porCobrar).toBe(cierre.locales[0].porCobrar);
  });

  it("los gastos del mes son de un lavadero de verdad: más del 10% de lo que entra, sin sueldos ni alquiler", () => {
    const f = finanzas(nuevo(), "ambos", "mes");
    expect(f.gastos / f.ingresos).toBeGreaterThan(0.1);
  });

  it("el mes no suma lo de noviembre", () => {
    const e = nuevo();
    const noviembre = e.lavados.some((l) => l.cobro && l.cobro.hora < Date.UTC(2026, 11, 1));
    expect(noviembre).toBe(true);
    expect(finanzas(e, "ambos", "mes").ingresos).toBe(aMano(e, "ambos", Date.UTC(2026, 11, 1)).ingresos);
  });

  it("un cobro y un gasto de ahora suman igual en hoy, semana y mes", () => {
    const base = nuevo();
    const r = cargarAuto(base, { patente: "AB123CD", telefono: "3515551234", servicio: "premium", local: 1, nombre: "Rita Benítez" });
    if (!r.ok) throw new Error("no cargó");
    const lavado = r.estado.lavados.at(-1) as Lavado;
    const cobrado = cobrar(secarYListo(r.estado, lavado.id), lavado.id, "efectivo");
    const g = cargarGasto(cobrado, { local: 1, concepto: "Luz", monto: "5000", medio: "efectivo", categoria: "servicios" });
    if (!g.ok) throw new Error("no cargó el gasto");
    for (const periodo of ["hoy", "semana", "mes"] as const) {
      expect(finanzas(g.estado, 1, periodo).ganancia - finanzas(base, 1, periodo).ganancia).toBe(lavado.importe - 5000);
    }
  });
});

describe("semilla con historia (S21)", () => {
  it("tiene cobros y gastos en casi todos los días del último mes", () => {
    const e = nuevo();
    const dias = (horas: number[]) => new Set(horas.filter((h) => h >= HOY - 30 * DIA).map(inicioDelDia)).size;
    expect(dias(e.lavados.flatMap((l) => (l.cobro ? [l.cobro.hora] : [])))).toBeGreaterThanOrEqual(24);
    expect(dias(e.gastos.map((g) => g.hora))).toBeGreaterThanOrEqual(24);
  });

  it("los que no vienen siguen sin venir", () => {
    expect(clientesDormidos(nuevo())).toHaveLength(9);
  });
});
