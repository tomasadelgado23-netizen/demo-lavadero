import { describe, expect, it } from "vitest";
import { arquear } from "./acciones/arqueo";
import { cargarAuto } from "./acciones/carga";
import { cobrar } from "./acciones/cobro";
import { cargarGasto } from "./acciones/gastos";
import { marcarListo } from "./acciones/listo";
import { cierreDelDia } from "./consultas/caja";
import { fechaLarga } from "./formato";
import { hojaDeCaja } from "./imprimir-caja";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado } from "./tipos";

const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);

function cobrado(e: Estado) {
  const r = cargarAuto(e, { patente: "AB123CD", telefono: "3515551234", servicio: "premium", local: 1, nombre: "Rita Benítez" });
  if (!r.ok) throw new Error("no cargó");
  const lavado = r.estado.lavados.at(-1) as Lavado;
  return { e: cobrar(marcarListo(r.estado, lavado.id), lavado.id, "transferencia", "Santander"), lavado };
}

describe("hoja para imprimir la caja (S9)", () => {
  it("trae negocio, local, fecha, autos, ingresos por medio y gastos del día y fijos, como la caja", () => {
    const e = nuevo();
    const h = hojaDeCaja(e, 1);
    const c = cierreDelDia(e).locales[0];
    expect(h.negocio).toBe(e.negocio);
    expect(h.local).toBe("Local 1");
    expect(h.fecha).toBe(fechaLarga(e.ahora));
    expect(h.ingresos.map((m) => m.nombre)).toEqual(["Efectivo", "Transferencia", "Crédito", "Débito"]);
    expect(h.ingresos.map((m) => m.monto)).toEqual(c.medios.map((m) => c.porMedio[m.id]));
    expect(h.cobrado).toBe(c.cobrado);
    expect(h.gastosDelDia).toBe(c.porTipo.diario);
    expect(h.costosFijos).toBe(c.porTipo.fijo);
    expect(h.esperado).toBe(c.enCaja);
  });

  it("las transferencias van por cuenta", () => {
    const antes = hojaDeCaja(nuevo(), 1);
    const { e, lavado } = cobrado(nuevo());
    const h = hojaDeCaja(e, 1);
    const santander = (x: typeof h) => x.ingresos.find((m) => m.id === "transferencia")?.cuentas.find((c) => c.cuenta === "Santander")?.monto ?? 0;
    expect(santander(h) - santander(antes)).toBe(lavado.importe);
    expect(h.ingresos.find((m) => m.id === "efectivo")?.cuentas).toEqual([]);
  });

  it("cuenta los autos lavados hoy en el local", () => {
    const antes = hojaDeCaja(nuevo(), 1);
    expect(hojaDeCaja(cobrado(nuevo()).e, 1).autos - antes.autos).toBe(1);
    expect(hojaDeCaja(cobrado(nuevo()).e, 2).autos).toBe(hojaDeCaja(nuevo(), 2).autos);
  });

  it("sin contar, contado y diferencia quedan en blanco; contada, los trae", () => {
    const e = nuevo();
    expect(hojaDeCaja(e, 1)).toMatchObject({ contado: null, diferencia: null });
    const esperado = cierreDelDia(e).locales[0].enCaja;
    const r = arquear(e, { local: 1, contado: String(esperado - 500), nota: "faltó cambio" });
    if (!r.ok) throw new Error("no contó");
    expect(hojaDeCaja(r.estado, 1)).toMatchObject({ contado: esperado - 500, diferencia: -500, nota: "faltó cambio" });
  });

  it("los gastos del local por tipo: un costo fijo va aparte del día", () => {
    const e = nuevo();
    const r = cargarGasto(e, { local: 1, concepto: "Adelanto de sueldo", monto: "20000", medio: "efectivo", categoria: "insumos", tipo: "fijo" });
    if (!r.ok) throw new Error("no cargó");
    expect(hojaDeCaja(r.estado, 1).costosFijos - hojaDeCaja(e, 1).costosFijos).toBe(20000);
    expect(hojaDeCaja(r.estado, 1).gastosDelDia).toBe(hojaDeCaja(e, 1).gastosDelDia);
  });
});
