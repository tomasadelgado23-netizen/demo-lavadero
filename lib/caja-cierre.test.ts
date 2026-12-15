import { describe, expect, it } from "vitest";
import { cargarGasto, cerrarDia, cobrar } from "./acciones";
import { recibirDeDueno } from "./bot";
import { cierreDelDia, resumenDelDia } from "./consultas";
import { pesos } from "./formato";
import { interpretarDueno } from "./interprete";
import { nuevo, listoSinCobrar, sumarAMano } from "./pruebas/caja";

describe("cierre del día (S8)", () => {
  it("cada número sale de los lavados cobrados y los gastos de hoy", () => {
    const e = nuevo();
    const cierre = cierreDelDia(e);
    for (const c of cierre.locales) {
      const mano = sumarAMano(e, c.local);
      expect(c.porMedio).toEqual(mano.porMedio);
      expect(c.gastos).toBe(mano.gastos);
      expect(c.porCobrar).toBe(mano.porCobrar);
      expect(c.gastosEfectivo).toBe(mano.gastosEfectivo);
      expect(c.enCaja).toBe(mano.porMedio.efectivo - mano.gastosEfectivo);
      expect(Object.values(c.porCategoria).reduce((t, n) => t + n, 0)).toBe(mano.gastos);
      expect(c.cobrado).toBe(Object.values(mano.porMedio).reduce((t, n) => t + n, 0));
    }
    expect(cierre.cobrado).toBe(cierre.locales.reduce((t, c) => t + c.cobrado, 0));
    expect(cierre.cobrado).toBeGreaterThan(0);
    expect(cierre.gastos).toBeGreaterThan(0);
    expect(cierre.gastosEfectivo).toBeLessThan(cierre.gastos);
  });

  it("lo facturado de cada local es lo cobrado más lo que falta cobrar, antes y después de las 21 (S6)", () => {
    for (const e of [nuevo(), cerrarDia(nuevo())]) {
      const resumen = resumenDelDia(e).locales;
      for (const c of cierreDelDia(e).locales) expect(resumen[c.local - 1].total).toBe(c.cobrado + c.porCobrar);
    }
  });

  it("lo que se cobra en la reunión pasa de «por cobrar» a la cuenta elegida", () => {
    const { e, lavado } = listoSinCobrar();
    const antes = cierreDelDia(e).locales[1];
    const despues = cierreDelDia(cobrar(e, lavado.id, "debito")).locales[1];
    expect(antes.porCobrar - despues.porCobrar).toBe(lavado.importe);
    expect(despues.porMedio.debito - antes.porMedio.debito).toBe(lavado.importe);
  });

  it("un gasto en efectivo resta del efectivo en caja de su local, y solo de ese", () => {
    const e = nuevo();
    const r = cargarGasto(e, { local: 2, concepto: "Viandas", monto: "8000", medio: "efectivo", categoria: "personal" });
    if (!r.ok) throw new Error("no guardó");
    const [uno, dos] = cierreDelDia(r.estado).locales;
    expect(cierreDelDia(e).locales[1].enCaja - dos.enCaja).toBe(8000);
    expect(uno.enCaja).toBe(cierreDelDia(e).locales[0].enCaja);
  });
});

describe("gastos por medio y categoría (S13)", () => {
  it("un gasto por transferencia no cambia el efectivo en caja", () => {
    const e = nuevo();
    const r = cargarGasto(e, { local: 1, concepto: "Luz", monto: "40000", medio: "transferencia", categoria: "servicios" });
    if (!r.ok) throw new Error("no guardó");
    const [antes, despues] = [cierreDelDia(e).locales[0], cierreDelDia(r.estado).locales[0]];
    expect(despues.enCaja).toBe(antes.enCaja);
    expect(despues.gastos - antes.gastos).toBe(40000);
    expect(despues.porCategoria.servicios - antes.porCategoria.servicios).toBe(40000);
  });

  it("la semilla trae un gasto pagado por transferencia", () => {
    expect(nuevo().gastos.some((g) => g.medio === "transferencia")).toBe(true);
  });

  it("el dueño ve los gastos por categoría en la caja; el reporte de las 21, los gastos del local que no contó (S7)", () => {
    const e = nuevo();
    const cierre = cierreDelDia(e);
    const texto = recibirDeDueno(e, "¿Cómo cerró la caja?").chatDueno.at(-1)?.texto ?? "";
    const reporte = cerrarDia(e).chatDueno[0].texto;
    expect(texto).toContain(`Insumos ${pesos(cierre.locales[0].porCategoria.insumos)}`);
    const [uno, dos] = cierreDelDia(cerrarDia(e)).locales;
    expect([uno.faltaContar, dos.faltaContar]).toEqual([true, true]);
    // En los datos de ejemplo, el Local 1 pagó todo en efectivo y el Local 2, nada.
    expect([uno.sinEfectivo, dos.gastosEfectivo]).toEqual([0, 0]);
    expect(reporte).toContain(`. Gastos ${pesos(uno.gastos)}, todo en efectivo`);
    expect(reporte).toContain(`. Gastos ${pesos(dos.gastos)}, nada en efectivo`);
  });
});

describe("el dueño y la caja (S8)", () => {
  it.each([
    ["¿Cómo cerró la caja hoy?", "caja"],
    ["cuanto entro en efectivo", "caja"],
    ["¿Cuánto hay en transferencias?", "caja"],
    ["¿Cómo cerró la caja ayer?", "duda"],
  ])("%s → %s", (texto, esperado) => {
    expect(interpretarDueno(texto)).toBe(esperado);
  });

  it("le contesta la caja de cada local con los números del cierre", () => {
    const e = nuevo();
    const texto = recibirDeDueno(e, "¿Cómo cerró la caja?").chatDueno.at(-1)?.texto ?? "";
    for (const c of cierreDelDia(e).locales) {
      expect(texto).toContain(pesos(c.porMedio.efectivo));
      expect(texto).toContain(pesos(c.enCaja));
    }
  });

  it("el reporte de las 21 trae la caja de cada local", () => {
    const e = cerrarDia(nuevo());
    for (const c of cierreDelDia(e).locales) expect(e.chatDueno[0].texto).toContain(`Local ${c.local}: ${pesos(c.enCaja)} en caja`);
  });
});
