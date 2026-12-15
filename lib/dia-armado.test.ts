import { describe, expect, it } from "vitest";
import { cerrarDia } from "./acciones";
import { recibirDeDueno } from "./bot";
import { cierreDelDia, cobradosHoy, gastosConjuntosDeHoy, gastosDeHoy, porCobrarDe, resumenDelDia, sinCobrar } from "./consultas";
import { finanzas } from "./finanzas";
import { a, diaArmado, diaSinContar } from "./pruebas/dia-armado";

const patentes = (lista: { patente: string }[]) => lista.map((l) => l.patente);
const cerrado = () => cerrarDia(diaArmado());

describe("la caja de un día armado a mano (S6)", () => {
  it("cada número de cada local, a las 21", () => {
    const [uno, dos] = cierreDelDia(cerrado()).locales;
    expect(uno).toMatchObject({
      porMedio: { efectivo: 60000, transferencia: 50000, credito: 0, debito: 40000 },
      cobrado: 150000, gastos: 28000, gastosEfectivo: 8000, sinEfectivo: 20000,
      porCategoria: { insumos: 8000, personal: 0, servicios: 20000, otro: 0 },
      enCaja: 52000, porCobrar: 50000, faltaContar: false,
      arqueo: { contado: 50000, diferencia: -2000, nota: "faltó cambio", cambioDespues: false },
    });
    expect(dos).toMatchObject({
      porMedio: { efectivo: 110000, transferencia: 0, credito: 30000, debito: 0 },
      cobrado: 140000, gastos: 24000, gastosEfectivo: 9000, sinEfectivo: 15000,
      porCategoria: { insumos: 15000, personal: 9000, servicios: 0, otro: 0 },
      enCaja: 101000, porCobrar: 30000, faltaContar: false,
      arqueo: { contado: 101500, diferencia: 500, nota: "vuelto de más", cambioDespues: false },
    });
  });

  it("los totales de los dos suman los locales; el gasto conjunto va aparte y no toca ninguna caja", () => {
    const c = cierreDelDia(cerrado());
    expect(c).toMatchObject({
      porMedio: { efectivo: 170000, transferencia: 50000, credito: 30000, debito: 40000 },
      cobrado: 290000, gastos: 52000, gastosEfectivo: 17000, sinEfectivo: 35000,
      enCaja: 153000, porCobrar: 80000, conjuntos: 80000,
    });
  });

  it("«Pagado sin efectivo» no resta del efectivo en caja", () => {
    for (const l of cierreDelDia(cerrado()).locales) {
      expect(l.enCaja).toBe(l.porMedio.efectivo - l.gastosEfectivo);
      expect(l.gastos).toBe(l.gastosEfectivo + l.sinEfectivo);
    }
  });

  it("las consultas de la pantalla de Caja: por cobrar, cobrados y gastos de cada local", () => {
    const e = cerrado();
    expect(patentes(sinCobrar(e, 1))).toEqual(["AE105AA"]);
    expect(patentes(sinCobrar(e, 2))).toEqual(["AF204BB"]);
    expect(porCobrarDe(e, 1)).toEqual({ autos: 1, total: 50000 });
    expect(porCobrarDe(e, 2)).toEqual({ autos: 1, total: 30000 });
    expect(patentes(cobradosHoy(e, 1))).toEqual(["AE104AA", "AE103AA", "AE102AA", "AE101AA"]);
    expect(patentes(cobradosHoy(e, 2))).toEqual(["AF203BB", "AF202BB", "AF201BB"]);
    expect(gastosDeHoy(e, 1).map((g) => g.concepto)).toEqual(["Luz", "Shampoo"]);
    expect(gastosDeHoy(e, 2).map((g) => g.concepto)).toEqual(["Paños", "Viandas"]);
    expect(gastosConjuntosDeHoy(e).map((g) => g.monto)).toEqual([80000]);
  });

  it("el que seguía lavando a las 21 queda listo 18:00 (entró 17:30, tradicional), no a la hora del clic", () => {
    const auto = cerrado().lavados.find((l) => l.patente === "AF204BB");
    expect(auto?.listo).toBe(a(18));
  });

  it("Finanzas «Hoy» de cada local: ingresos = cobrado; gastos = todos los del local (también los sin efectivo)", () => {
    const e = cerrado();
    for (const l of cierreDelDia(e).locales) {
      const f = finanzas(e, l.local, "hoy");
      expect(f.ingresos).toBe(l.cobrado);
      expect(f.gastos).toBe(l.gastos);
      expect(f.porCobrar).toBe(l.porCobrar);
      expect(f.autos).toBe(cobradosHoy(e, l.local).length);
      expect(Object.fromEntries(f.porMedio.map((m) => [m.id, m.monto]))).toEqual(l.porMedio);
    }
    expect(finanzas(e, 1, "hoy")).toMatchObject({ ingresos: 150000, gastos: 28000, ganancia: 122000 });
    expect(finanzas(e, 2, "hoy")).toMatchObject({ ingresos: 140000, gastos: 24000, ganancia: 116000 });
  });

  it("Finanzas «Hoy» de los dos: los gastos suman el conjunto, y lo lavado = ingresos + falta cobrar", () => {
    const e = cerrado();
    const f = finanzas(e, "ambos", "hoy");
    const c = cierreDelDia(e);
    expect(f).toMatchObject({ ingresos: 290000, gastos: 132000, ganancia: 158000, porCobrar: 80000 });
    expect(f.gastos).toBe(c.gastos + c.conjuntos);
    expect(resumenDelDia(e).total).toBe(f.ingresos + f.porCobrar);
    expect(resumenDelDia(e)).toMatchObject({ total: 370000, autos: 9, totalAntes: 320000, autosAntes: 8 });
  });
});

describe("«todavía no contó la caja», solo cuando corresponde (S6)", () => {
  it("antes de las 21 no se avisa: el día sigue y se cuenta al cerrar", () => {
    const e = diaSinContar();
    expect(cierreDelDia(e).locales.map((l) => l.faltaContar)).toEqual([false, false]);
    const texto = recibirDeDueno(e, "¿Cómo cerró la caja?").chatDueno.at(-1)?.texto ?? "";
    expect(texto).not.toContain("todavía no contó");
  });

  it("a las 21, el local que movió efectivo y no contó", () => {
    const e = cerrarDia(diaSinContar());
    expect(cierreDelDia(e).locales.map((l) => l.faltaContar)).toEqual([true, true]);
    const texto = recibirDeDueno(e, "¿Cómo cerró la caja?").chatDueno.at(-1)?.texto ?? "";
    expect(texto).toContain("Local 1 todavía no contó la caja");
    expect(texto).toContain("Local 2 todavía no contó la caja");
  });

  it("a las 21, un local sin efectivo en todo el día no tiene nada que contar", () => {
    const base = diaSinContar();
    const sinEfectivo = {
      ...base,
      lavados: base.lavados.map((l) => (l.local === 2 && l.cobro ? { ...l, cobro: { ...l.cobro, medio: "debito" as const } } : l)),
      gastos: base.gastos.filter((g) => !(g.local === 2 && g.medio === "efectivo")),
    };
    expect(cierreDelDia(cerrarDia(sinEfectivo)).locales.map((l) => l.faltaContar)).toEqual([true, false]);
  });

  it("«Falta cobrar» se dice como pendiente: no es plata que entró", () => {
    const texto = recibirDeDueno(diaArmado(), "¿Cómo cerró la caja?").chatDueno.at(-1)?.texto ?? "";
    expect(texto).toContain("Falta cobrar: $50.000 (todavía no entró)");
    expect(texto).not.toContain("Por cobrar:");
  });
});
