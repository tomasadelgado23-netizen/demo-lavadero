import { describe, expect, it } from "vitest";
import { arquear, cerrarDia } from "./acciones";
import { cierreDelDia } from "./consultas";
import { diaArmado, diaSinContar } from "./pruebas/dia-armado";
import { nuevo } from "./pruebas/locales";
import type { Estado } from "./tipos";

const reporteDe = (e: Estado) => cerrarDia(e, true).chatDueno[0].texto;
const lineas = (texto: string) => texto.split("\n");

function contarJusto(e: Estado): Estado {
  return ([1, 2] as const).reduce((x, local) => {
    const r = arquear(x, { local, contado: String(cierreDelDia(x).locales[local - 1].enCaja), nota: "" });
    if (!r.ok) throw new Error("no contó");
    return r.estado;
  }, e);
}

describe("el resumen de las 21, corto (S7)", () => {
  it("con el día armado: el total primero, una línea por local, la caja en una línea y el detalle solo del que falta", () => {
    expect(lineas(reporteDe(diaArmado()))).toEqual([
      "Así cerró el martes 8/12: *$370.000 · 9 autos* (+16% vs el martes pasado)",
      "Cobrado $290.000 · falta cobrar $80.000",
      "Local 1: $200.000 · 5 autos (+67%)",
      "Local 2: $170.000 · 4 autos (-15%)",
      "",
      "*Caja*, efectivo sin el fondo:",
      "Local 1: $52.000 en caja · faltan $2.000 (faltó cambio)",
      "↳ Efectivo $60.000, Transferencia $50.000, Débito $40.000. Gastos $28.000, $8.000 en efectivo",
      "Local 2: $101.000 en caja · sobran $500 (vuelto de más)",
      "Gastos conjuntos: $80.000 (no salen de ninguna caja)",
    ]);
  });

  it("entra en una pantalla de celular: como mucho 12 líneas, aunque falte contar en los dos locales", () => {
    expect(lineas(reporteDe(diaArmado())).length).toBeLessThanOrEqual(12);
    const sinContar = reporteDe(diaSinContar());
    expect(lineas(sinContar).length).toBeLessThanOrEqual(12);
    expect(sinContar).toContain("Local 1: $52.000 en caja · todavía no contó la caja");
    expect(sinContar).toContain("Local 2: $101.000 en caja · todavía no contó la caja");
    expect(lineas(sinContar).filter((l) => l.startsWith("↳ "))).toHaveLength(2);
    expect(lineas(reporteDe(nuevo())).length).toBeLessThanOrEqual(12);
  });

  it("si nada está raro, sin detalle por medio ni gastos: manda a Finanzas", () => {
    const texto = reporteDe(contarJusto(diaSinContar()));
    expect(texto).toContain("Local 1: $52.000 en caja · contada, coincide");
    expect(texto).toContain("Local 2: $101.000 en caja · contada, coincide");
    expect(texto).not.toContain("↳");
    expect(texto).not.toContain("Transferencia");
    expect(lineas(texto).at(-1)).toBe("Detalle en Finanzas.");
  });

  it("sin gastos conjuntos, sin esa línea; sin pendientes, sin «falta cobrar»", () => {
    const base = contarJusto(diaSinContar());
    const sinConjuntos = { ...base, gastos: base.gastos.filter((g) => g.local !== "ambos") };
    expect(reporteDe(sinConjuntos)).not.toContain("Gastos conjuntos");
    const todoCobrado = { ...sinConjuntos, lavados: sinConjuntos.lavados.filter((l) => l.patente !== "AE105AA" && l.patente !== "AF204BB") };
    const texto = reporteDe(todoCobrado);
    expect(texto).not.toContain("falta cobrar");
    expect(lineas(texto)[1]).toBe("Local 1: $150.000 · 4 autos (+25%)");
  });
});
