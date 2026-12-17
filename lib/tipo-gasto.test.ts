import { describe, expect, it } from "vitest";
import { cargarGasto, editarGasto, type DatosGasto } from "./acciones/gastos";
import { cierreDelDia, tipoDeGasto } from "./consultas/caja";
import { finanzas } from "./finanzas";
import { crearSemilla } from "./semilla";
import type { Estado } from "./tipos";

const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);
const LUZ: DatosGasto = { local: 1, concepto: "Luz", monto: "50.000", medio: "transferencia", categoria: "servicios", tipo: "fijo" };
const AGUA: DatosGasto = { local: 1, concepto: "Agua mineral", monto: "3.000", medio: "efectivo", categoria: "insumos" };

function cargar(e: Estado, datos: DatosGasto) {
  const r = cargarGasto(e, datos);
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
}

describe("gastos del día y costos fijos (S8)", () => {
  it("se carga como costo fijo; sin elegir, es del día", () => {
    const e = cargar(cargar(nuevo(), LUZ), AGUA);
    expect(e.gastos.at(-2)?.tipo).toBe("fijo");
    expect(e.gastos.at(-1)?.tipo).toBe("diario");
  });

  it("un gasto viejo sin tipo cuenta como del día", () => {
    const [g] = nuevo().gastos;
    expect(tipoDeGasto({ ...g, tipo: undefined })).toBe("diario");
  });

  it("Caja muestra los dos subtotales y suman los gastos del local", () => {
    const e = nuevo();
    const r = cargar(cargar(e, LUZ), AGUA);
    const antes = cierreDelDia(e).locales[0];
    const despues = cierreDelDia(r).locales[0];
    expect(despues.porTipo.fijo - antes.porTipo.fijo).toBe(50000);
    expect(despues.porTipo.diario - antes.porTipo.diario).toBe(3000);
    expect(despues.porTipo.diario + despues.porTipo.fijo).toBe(despues.gastos);
    expect(cierreDelDia(r).porTipo.fijo - cierreDelDia(e).porTipo.fijo).toBe(50000);
  });

  it("Finanzas muestra los dos subtotales, con los conjuntos", () => {
    const e = nuevo();
    const r = cargar(cargar(e, { ...LUZ, local: "ambos" }), AGUA);
    const f = finanzas(r, "ambos", "hoy");
    expect(f.porTipo.fijo - finanzas(e, "ambos", "hoy").porTipo.fijo).toBe(50000);
    expect(f.porTipo.diario - finanzas(e, "ambos", "hoy").porTipo.diario).toBe(3000);
    expect(f.porTipo.diario + f.porTipo.fijo).toBe(f.gastos);
  });

  it("al corregirlo se puede cambiar el tipo; sin decir nada, queda el que tenía", () => {
    const e = cargar(nuevo(), LUZ);
    const id = e.gastos.at(-1)!.id;
    const igual = editarGasto(e, id, { ...LUZ, tipo: undefined, concepto: "Luz de diciembre" });
    if (!igual.ok) throw new Error("no editó");
    expect(igual.estado.gastos.at(-1)?.tipo).toBe("fijo");
    const cambiado = editarGasto(e, id, { ...LUZ, tipo: "diario" });
    if (!cambiado.ok) throw new Error("no editó");
    expect(cambiado.estado.gastos.at(-1)?.tipo).toBe("diario");
  });
});
