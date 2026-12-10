import { describe, expect, it } from "vitest";
import { cargarAuto, cargarGasto, cerrarDia, cobrar, marcarListo } from "./acciones";
import { recibirDeDueno } from "./bot";
import { cierreDelDia } from "./consultas";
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
  const gastos = e.gastos.filter((g) => g.local === local && deHoy(e, g.hora)).reduce((t, g) => t + g.monto, 0);
  const porMedio = Object.fromEntries(
    MEDIOS_EN_ORDEN.map((m) => [m, cobrados.filter((l) => l.cobro?.medio === m).reduce((t, l) => t + l.importe, 0)]),
  );
  const porCobrar = e.lavados
    .filter((l) => l.local === local && l.listo !== null && !l.cobro && deHoy(e, l.listo))
    .reduce((t, l) => t + l.importe, 0);
  return { porMedio, gastos, porCobrar };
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
    const r = cargarGasto(nuevo(), { local: 1, concepto: "  Shampoo  ", monto: "$ 12.500" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.estado.gastos.at(-1)).toMatchObject({ local: 1, concepto: "Shampoo", monto: 12500 });
  });

  it("dice qué falta y no guarda nada", () => {
    const r = cargarGasto(nuevo(), { local: 1, concepto: " ", monto: "0" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errores).sort()).toEqual(["concepto", "monto"]);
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
      expect(c.enCaja).toBe(mano.porMedio.efectivo - mano.gastos);
      expect(c.cobrado).toBe(Object.values(mano.porMedio).reduce((t, n) => t + n, 0));
    }
    expect(cierre.cobrado).toBe(cierre.locales.reduce((t, c) => t + c.cobrado, 0));
    expect(cierre.cobrado).toBeGreaterThan(0);
    expect(cierre.gastos).toBeGreaterThan(0);
  });

  it("lo que se cobra en la reunión pasa de «por cobrar» a la cuenta elegida", () => {
    const { e, lavado } = listoSinCobrar();
    const antes = cierreDelDia(e).locales[1];
    const despues = cierreDelDia(cobrar(e, lavado.id, "mercadoPago")).locales[1];
    expect(antes.porCobrar - despues.porCobrar).toBe(lavado.importe);
    expect(despues.porMedio.mercadoPago - antes.porMedio.mercadoPago).toBe(lavado.importe);
  });

  it("un gasto resta del efectivo en caja de su local, y solo de ese", () => {
    const e = nuevo();
    const r = cargarGasto(e, { local: 2, concepto: "Viandas", monto: "8000" });
    if (!r.ok) throw new Error("no guardó");
    const [uno, dos] = cierreDelDia(r.estado).locales;
    expect(cierreDelDia(e).locales[1].enCaja - dos.enCaja).toBe(8000);
    expect(uno.enCaja).toBe(cierreDelDia(e).locales[0].enCaja);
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

  it("el reporte de las 21 trae la caja de los dos juntos", () => {
    const e = cerrarDia(nuevo());
    const cierre = cierreDelDia(e);
    expect(e.chatDueno[0].texto).toContain(`Efectivo en caja: ${pesos(cierre.enCaja)}`);
  });
});
