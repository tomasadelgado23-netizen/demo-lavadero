import { describe, expect, it } from "vitest";
import { anularGasto, cargarAuto, cargarGasto, cerrarDia, cobrar, deshacerCobro, editarGasto, marcarListo } from "./acciones";
import { recibirDeDueno } from "./bot";
import { cierreDelDia, cobradosHoy, sinCobrar } from "./consultas";
import { DIA, pesos } from "./formato";
import { interpretarDueno } from "./interprete";
import { MEDIOS_EN_ORDEN } from "./negocio";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado, LocalId } from "./tipos";

const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);

/** Un auto cargado y listo en el Local 2, todavía sin cobrar. */
function listoSinCobrar(e: Estado = nuevo()) {
  const r = cargarAuto(e, { patente: "AB123CD", telefono: "3515551234", servicio: "premium", local: 2 });
  if (!r.ok) throw new Error("no cargó");
  const lavado = r.estado.lavados.at(-1) as Lavado;
  return { e: marcarListo(r.estado, lavado.id, "ejemplo"), lavado };
}

const deHoy = (e: Estado, hora: number) => hora >= HOY && hora < HOY + DIA;

/** El cierre, sumado a mano desde los lavados y los gastos. */
function sumarAMano(e: Estado, local: LocalId) {
  const cobrados = e.lavados.filter((l) => l.local === local && l.cobro && deHoy(e, l.cobro.hora));
  const delDia = e.gastos.filter((g) => g.local === local && deHoy(e, g.hora));
  const gastos = delDia.reduce((t, g) => t + g.monto, 0);
  const gastosEfectivo = delDia.filter((g) => g.medio === "efectivo").reduce((t, g) => t + g.monto, 0);
  const porMedio = Object.fromEntries(
    MEDIOS_EN_ORDEN.map((m) => [m, cobrados.filter((l) => l.cobro?.medio === m).reduce((t, l) => t + l.importe, 0)]),
  );
  const porCobrar = e.lavados
    .filter((l) => l.local === local && l.listo !== null && !l.cobro && deHoy(e, l.listo))
    .reduce((t, l) => t + l.importe, 0);
  return { porMedio, gastos, gastosEfectivo, porCobrar };
}

describe("cobrar (S8)", () => {
  it("un auto listo se cobra con el medio elegido, a la hora del reloj", () => {
    const { e, lavado } = listoSinCobrar();
    const cobrado = cobrar(e, lavado.id, "nacion");
    expect(cobrado.lavados.find((l) => l.id === lavado.id)?.cobro).toEqual({ medio: "nacion", hora: e.ahora });
  });

  it("no se cobra un auto que se está lavando, ni dos veces el mismo", () => {
    const r = cargarAuto(nuevo(), { patente: "AB123CD", telefono: "3515551234", servicio: "premium", local: 2 });
    if (!r.ok) throw new Error("no cargó");
    const adentro = r.estado.lavados.at(-1) as Lavado;
    expect(cobrar(r.estado, adentro.id, "efectivo")).toBe(r.estado);
    const { e, lavado } = listoSinCobrar();
    const una = cobrar(e, lavado.id, "efectivo");
    expect(cobrar(una, lavado.id, "mercadoPago")).toBe(una);
  });
});

describe("cargarGasto (S8)", () => {
  it("guarda el gasto del local con el monto en pesos enteros", () => {
    const r = cargarGasto(nuevo(), { local: 1, concepto: "  Shampoo  ", monto: "$ 12.500", medio: "nacion", categoria: "insumos" });
    expect(r.ok).toBe(true);
    if (r.ok)
      expect(r.estado.gastos.at(-1)).toMatchObject({ local: 1, concepto: "Shampoo", monto: 12500, medio: "nacion", categoria: "insumos" });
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
    const cobrado = cobrar(e, lavado.id, "mercadoPago");
    expect(cobradosHoy(cobrado).map((l) => l.id)).toContain(lavado.id);
    const deshecho = deshacerCobro(cobrado, lavado.id);
    expect(deshecho.lavados.find((l) => l.id === lavado.id)?.cobro).toBeNull();
    expect(sinCobrar(deshecho).map((l) => l.id)).toContain(lavado.id);
    expect(cobradosHoy(deshecho).map((l) => l.id)).not.toContain(lavado.id);
    expect(cierreDelDia(deshecho)).toEqual(cierreDelDia(e));
  });

  it("después de deshacer se cobra con el medio correcto", () => {
    const { e, lavado } = listoSinCobrar();
    const bien = cobrar(deshacerCobro(cobrar(e, lavado.id, "mercadoPago"), lavado.id), lavado.id, "efectivo");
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
    const r = editarGasto({ ...e, ahora: e.ahora + 60_000 }, gasto.id, { ...LUZ, local: 2, monto: "4.000", medio: "nacion" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.estado.gastos).toHaveLength(e.gastos.length);
    expect(r.estado.gastos.find((g) => g.id === gasto.id)).toEqual({ ...gasto, local: 2, monto: 4000, medio: "nacion" });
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

  it("lo que se cobra en la reunión pasa de «por cobrar» a la cuenta elegida", () => {
    const { e, lavado } = listoSinCobrar();
    const antes = cierreDelDia(e).locales[1];
    const despues = cierreDelDia(cobrar(e, lavado.id, "mercadoPago")).locales[1];
    expect(antes.porCobrar - despues.porCobrar).toBe(lavado.importe);
    expect(despues.porMedio.mercadoPago - antes.porMedio.mercadoPago).toBe(lavado.importe);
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
    const r = cargarGasto(e, { local: 1, concepto: "Luz", monto: "40000", medio: "mercadoPago", categoria: "servicios" });
    if (!r.ok) throw new Error("no guardó");
    const [antes, despues] = [cierreDelDia(e).locales[0], cierreDelDia(r.estado).locales[0]];
    expect(despues.enCaja).toBe(antes.enCaja);
    expect(despues.gastos - antes.gastos).toBe(40000);
    expect(despues.porCategoria.servicios - antes.porCategoria.servicios).toBe(40000);
  });

  it("la semilla trae un gasto pagado por transferencia", () => {
    expect(nuevo().gastos.some((g) => g.medio !== "efectivo")).toBe(true);
  });

  it("el dueño ve los gastos por categoría en la caja y en el reporte de las 21", () => {
    const e = nuevo();
    const cierre = cierreDelDia(e);
    const texto = recibirDeDueno(e, "¿Cómo cerró la caja?").chatDueno.at(-1)?.texto ?? "";
    const reporte = cerrarDia(e).chatDueno[0].texto;
    expect(texto).toContain(`Insumos ${pesos(cierre.locales[0].porCategoria.insumos)}`);
    for (const c of cierreDelDia(cerrarDia(e)).locales) expect(reporte).toContain(`Insumos ${pesos(c.porCategoria.insumos)}`);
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
    for (const c of cierreDelDia(e).locales) expect(e.chatDueno[0].texto).toContain(`Efectivo en caja: ${pesos(c.enCaja)}`);
  });
});
