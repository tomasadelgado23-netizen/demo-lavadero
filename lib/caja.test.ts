import { describe, expect, it } from "vitest";
import { anularGasto, cargarAuto, cargarGasto, cobrar, deshacerCobro, editarGasto } from "./acciones";
import { cierreDelDia, cobradosHoy, sinCobrar } from "./consultas";
import type { Lavado } from "./tipos";
import { nuevo, listoSinCobrar } from "./pruebas/caja";

describe("cobrar (S8)", () => {
  it("un auto listo se cobra con el medio elegido, a la hora del reloj", () => {
    const { e, lavado } = listoSinCobrar();
    const cobrado = cobrar(e, lavado.id, "transferencia");
    expect(cobrado.lavados.find((l) => l.id === lavado.id)?.cobro).toEqual({ medio: "transferencia", hora: e.ahora });
  });

  it("no se cobra un auto que se está lavando, ni dos veces el mismo", () => {
    const r = cargarAuto(nuevo(), { patente: "AB123CD", telefono: "3515551234", servicio: "premium", local: 2, nombre: "Rita Benítez" });
    if (!r.ok) throw new Error("no cargó");
    const adentro = r.estado.lavados.at(-1) as Lavado;
    expect(cobrar(r.estado, adentro.id, "efectivo")).toBe(r.estado);
    const { e, lavado } = listoSinCobrar();
    const una = cobrar(e, lavado.id, "efectivo");
    expect(cobrar(una, lavado.id, "debito")).toBe(una);
  });
});

describe("cargarGasto (S8)", () => {
  it("guarda el gasto del local con el monto en pesos enteros", () => {
    const r = cargarGasto(nuevo(), { local: 1, concepto: "  Shampoo  ", monto: "$ 12.500", medio: "transferencia", categoria: "insumos" });
    expect(r.ok).toBe(true);
    if (r.ok)
      expect(r.estado.gastos.at(-1)).toMatchObject({ local: 1, concepto: "Shampoo", monto: 12500, medio: "transferencia", categoria: "insumos" });
  });

  it("dice qué falta y no guarda nada", () => {
    const r = cargarGasto(nuevo(), { local: 1, concepto: " ", monto: "0", medio: "efectivo", categoria: "otro" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errores).sort()).toEqual(["concepto", "monto"]);
  });

  it.each(["1500,50", "-2000", "999999999999"])("con %j no guarda nada (bug QA 1)", (monto) => {
    const e = nuevo();
    const r = cargarGasto(e, { local: 1, concepto: "Luz", monto, medio: "efectivo", categoria: "servicios" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores.monto).toBeTruthy();
  });
});

describe("corregir un cobro (bug QA 2)", () => {
  it("deshacer un cobro deja el auto otra vez por cobrar y la caja como antes", () => {
    const { e, lavado } = listoSinCobrar();
    const cobrado = cobrar(e, lavado.id, "debito");
    expect(cobradosHoy(cobrado).map((l) => l.id)).toContain(lavado.id);
    const deshecho = deshacerCobro(cobrado, lavado.id);
    expect(deshecho.lavados.find((l) => l.id === lavado.id)?.cobro).toBeNull();
    expect(sinCobrar(deshecho).map((l) => l.id)).toContain(lavado.id);
    expect(cobradosHoy(deshecho).map((l) => l.id)).not.toContain(lavado.id);
    expect(cierreDelDia(deshecho)).toEqual(cierreDelDia(e));
  });

  it("después de deshacer se cobra con el medio correcto", () => {
    const { e, lavado } = listoSinCobrar();
    const bien = cobrar(deshacerCobro(cobrar(e, lavado.id, "debito"), lavado.id), lavado.id, "efectivo");
    expect(bien.lavados.find((l) => l.id === lavado.id)?.cobro?.medio).toBe("efectivo");
  });

  it("un auto sin cobrar no cambia", () => {
    const { e, lavado } = listoSinCobrar();
    expect(deshacerCobro(e, lavado.id)).toBe(e);
  });
});

describe("corregir un gasto (bug QA 2)", () => {
  const LUZ = { local: 1, concepto: "Luz", monto: "40000", medio: "efectivo", categoria: "servicios" } as const;
  function conGasto() {
    const r = cargarGasto(nuevo(), LUZ);
    if (!r.ok) throw new Error("no cargó");
    return { e: r.estado, gasto: r.estado.gastos.at(-1)! };
  }

  it("editar cambia los datos y deja el mismo gasto, con su id y su hora", () => {
    const { e, gasto } = conGasto();
    const r = editarGasto({ ...e, ahora: e.ahora + 60_000 }, gasto.id, { ...LUZ, local: 2, monto: "4.000", medio: "transferencia" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.estado.gastos).toHaveLength(e.gastos.length);
    expect(r.estado.gastos.find((g) => g.id === gasto.id)).toEqual({ ...gasto, local: 2, monto: 4000, medio: "transferencia" });
  });

  it("editar con un monto inválido no cambia nada", () => {
    const { e, gasto } = conGasto();
    const r = editarGasto(e, gasto.id, { ...LUZ, monto: "-5" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores.monto).toBeTruthy();
  });

  it("anular saca el gasto y la caja vuelve a como estaba", () => {
    const antes = nuevo();
    const { e, gasto } = conGasto();
    const anulado = anularGasto(e, gasto.id);
    expect(anulado.gastos.find((g) => g.id === gasto.id)).toBeUndefined();
    expect(cierreDelDia(anulado)).toEqual(cierreDelDia(antes));
  });
});
