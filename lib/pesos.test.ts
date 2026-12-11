import { describe, expect, it } from "vitest";
import { TOPE_PESOS, leerPesos } from "./pesos";

describe("leerPesos — un monto como lo escribe el encargado", () => {
  it.each([
    ["12500", 12500],
    ["12.500", 12500],
    ["$ 12.500", 12500],
    ["$12.500", 12500],
    [" 1.250.000 ", 1250000],
    ["1500,00", 1500],
    ["0", 0],
  ])("%j son %d pesos", (texto, pesos) => {
    expect(leerPesos(texto)).toEqual({ ok: true, pesos });
  });

  it("con centavos no se guarda otro número: pide el monto sin centavos", () => {
    const r = leerPesos("1500,50");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/sin centavos/i);
  });

  it("un negativo no se guarda como positivo", () => {
    const r = leerPesos("-2000");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/negativo/i);
  });

  it("un número más grande que el tope no se guarda", () => {
    const r = leerPesos("999999999999");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("$10.000.000");
    expect(leerPesos(String(TOPE_PESOS))).toEqual({ ok: true, pesos: TOPE_PESOS });
  });

  it.each(["", "  ", "abc", "12a", "1.5", "12.50.0", "$"])("%j no es un monto", (texto) => {
    expect(leerPesos(texto).ok).toBe(false);
  });
});
