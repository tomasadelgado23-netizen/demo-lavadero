import { describe, expect, it } from "vitest";
import { arquear, cargarGasto, cerrarDia, cobrar, deshacerCobro } from "./acciones";
import {
  cierreDelDia,
  cifrasDeCaja,
  cobradosHoy,
  cuentasPorFiltro,
  estadoDeLaCaja,
  filtrarMovimientos,
  movimientosDeHoy,
  sinCobrar,
  type Movimiento,
} from "./consultas";
import { MINUTO } from "./formato";
import { diaArmado, diaSinContar } from "./pruebas/dia-armado";
import { vacio } from "./pruebas/locales";
import type { Estado, LocalId } from "./tipos";

/** Sin autos ni gastos: la semilla trae gastos de hoy. */
const nada = (): Estado => ({ ...vacio(), gastos: [] });

/** Cómo se lee cada fila: la patente del cobro o el concepto del gasto. */
const leer = (m: Movimiento) => (m.tipo === "cobro" ? m.lavado.patente : m.gasto.concepto);

function contar(e: Estado, local: LocalId, contado: string, nota = "") {
  const r = arquear(e, { local, contado, nota });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
}

function gastar(e: Estado, local: LocalId | "ambos", monto: string, medio: "efectivo" | "transferencia" = "efectivo") {
  const r = cargarGasto(e, { local, concepto: "Prueba", monto, medio, categoria: "otro" });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
}

describe("movimientos de hoy en Caja (S23)", () => {
  it("cobros y gastos del local juntos, el último arriba, con el gasto de los dos locales marcado", () => {
    const movs = movimientosDeHoy(diaSinContar(), 1);
    expect(movs.map(leer)).toEqual(["AE104AA", "AE103AA", "Contador", "AE102AA", "AE101AA", "Luz", "Shampoo"]);
    expect(movs.filter((m) => m.tipo === "gasto" && m.conjunto).map(leer)).toEqual(["Contador"]);
    expect(movimientosDeHoy(diaSinContar(), 2).map(leer)).toEqual(["AF203BB", "Paños", "Viandas", "AF202BB", "Contador", "AF201BB"]);
  });

  it("los filtros y sus cuentas: el efectivo es solo lo que entra o sale de la caja del local", () => {
    const movs = movimientosDeHoy(diaSinContar(), 1);
    expect(cuentasPorFiltro(movs)).toEqual({ todo: 7, cobros: 4, gastos: 3, efectivo: 3 });
    expect(filtrarMovimientos(movs, "cobros").map(leer)).toEqual(["AE104AA", "AE103AA", "AE102AA", "AE101AA"]);
    expect(filtrarMovimientos(movs, "gastos").map(leer)).toEqual(["Contador", "Luz", "Shampoo"]);
    expect(filtrarMovimientos(movs, "efectivo").map(leer)).toEqual(["AE104AA", "AE101AA", "Shampoo"]);
    expect(filtrarMovimientos(movs, "todo")).toEqual(movs);
  });

  it("un gasto de los dos locales en efectivo aparece en Gastos pero no en Efectivo", () => {
    const movs = movimientosDeHoy(gastar(diaSinContar(), "ambos", "5000"), 1);
    expect(cuentasPorFiltro(movs)).toEqual({ todo: 8, cobros: 4, gastos: 4, efectivo: 3 });
  });

  it("suman lo mismo que el cierre del día: cobrado, gastos del local y efectivo en caja", () => {
    for (const e of [diaSinContar(), diaArmado()]) {
      for (const c of cierreDelDia(e).locales) {
        const movs = movimientosDeHoy(e, c.local);
        const suma = (lista: Movimiento[]) => lista.reduce((t, m) => t + m.monto, 0);
        expect(suma(filtrarMovimientos(movs, "cobros"))).toBe(c.cobrado);
        expect(suma(movs.filter((m) => m.tipo === "gasto" && !m.conjunto))).toBe(c.gastos);
        const caja = filtrarMovimientos(movs, "efectivo").reduce((t, m) => t + (m.tipo === "cobro" ? m.monto : -m.monto), 0);
        expect(caja).toBe(c.enCaja);
      }
    }
  });

  it("sin nada hoy, la lista está vacía y las cuentas en cero", () => {
    expect(movimientosDeHoy(nada(), 1)).toEqual([]);
    expect(cuentasPorFiltro([])).toEqual({ todo: 0, cobros: 0, gastos: 0, efectivo: 0 });
  });
});

describe("las cuatro cifras de Caja (S23, S6)", () => {
  it("facturado = cobrado + falta cobrar, con los autos de cada uno; gastos con su parte en efectivo", () => {
    expect(cifrasDeCaja(diaSinContar(), 1)).toEqual({
      facturado: 200000, autos: 5, cobrado: 150000, efectivo: 60000, porCobrar: 50000, autosSinCobrar: 1, deOtrosDias: 0,
      gastos: 28000, gastosEfectivo: 8000, conjuntos: 80000,
    });
    // El AF204BB sigue lavando: no factura ni está por cobrar.
    expect(cifrasDeCaja(diaSinContar(), 2)).toMatchObject({ facturado: 140000, autos: 3, porCobrar: 0, autosSinCobrar: 0 });
  });

  it("coinciden con el cierre del día en cada local", () => {
    const e = cerrarDia(diaArmado(), true);
    for (const c of cierreDelDia(e).locales) {
      const f = cifrasDeCaja(e, c.local);
      expect(f).toMatchObject({ cobrado: c.cobrado, efectivo: c.porMedio.efectivo, porCobrar: c.porCobrar, gastos: c.gastos, gastosEfectivo: c.gastosEfectivo });
      expect(f.facturado).toBe(c.cobrado + c.porCobrar);
      expect(f.autos).toBe(cobradosHoy(e, c.local).length + sinCobrar(e, c.local).length);
    }
  });
});

describe("la barra del efectivo en caja (S23, S6)", () => {
  it("antes de contar: «sin contar» y «Contar la caja»", () => {
    expect(estadoDeLaCaja(diaSinContar(), 1)).toEqual({ enCaja: 52000, estado: "sinContar", texto: "sin contar", boton: "Contar la caja", alerta: false });
  });

  it("contada con diferencia: «Faltan $2.000» o «Sobran $500», y «Ver detalle»", () => {
    expect(estadoDeLaCaja(diaArmado(), 1)).toEqual({ enCaja: 52000, estado: "faltan", texto: "Faltan $2.000", boton: "Ver detalle", alerta: true });
    expect(estadoDeLaCaja(diaArmado(), 2)).toEqual({ enCaja: 101000, estado: "sobran", texto: "Sobran $500", boton: "Ver detalle", alerta: true });
  });

  it("contada justo: «Coincide»", () => {
    expect(estadoDeLaCaja(contar(diaSinContar(), 1, "52.000"), 1)).toMatchObject({ estado: "coincide", texto: "Coincide", boton: "Ver detalle", alerta: false });
  });

  it("un cobro en efectivo después de contar pide volver a contar", () => {
    const contada = contar(diaSinContar(), 1, "52000");
    // Un rato después de contar.
    const cobrado = cobrar({ ...contada, ahora: contada.ahora + MINUTO }, "l-AE105AA", "efectivo");
    expect(estadoDeLaCaja(cobrado, 1)).toEqual({
      enCaja: 102000, estado: "recontar", texto: "cambió el efectivo después de contar", boton: "Volvé a contar", alerta: true,
    });
    // Deshacer ese cobro deja la caja como estaba al contar.
    expect(estadoDeLaCaja(deshacerCobro(cobrado, "l-AE105AA"), 1)).toMatchObject({ enCaja: 52000, estado: "coincide" });
  });

  it("un gasto en efectivo baja el efectivo en caja; uno de los dos locales no lo toca", () => {
    expect(estadoDeLaCaja(gastar(diaSinContar(), 1, "2.000"), 1).enCaja).toBe(50000);
    expect(estadoDeLaCaja(gastar(diaSinContar(), "ambos", "2.000"), 1).enCaja).toBe(52000);
    expect(estadoDeLaCaja(gastar(diaSinContar(), 1, "2.000", "transferencia"), 1).enCaja).toBe(52000);
  });

  it("desde las 21, el local que movió efectivo y no contó: «todavía no contó la caja»", () => {
    expect(estadoDeLaCaja(cerrarDia(diaSinContar(), true), 1)).toMatchObject({ estado: "faltaContar", texto: "todavía no contó la caja", boton: "Contar la caja", alerta: true });
  });

  it("sin efectivo en todo el día no hay nada que contar", () => {
    expect(estadoDeLaCaja(nada(), 1)).toEqual({ enCaja: 0, estado: "nada", texto: "nada que contar hoy", boton: null, alerta: false });
  });

  it("el efectivo en caja es el mismo del cierre del día", () => {
    const e = diaArmado();
    for (const c of cierreDelDia(e).locales) expect(estadoDeLaCaja(e, c.local).enCaja).toBe(c.enCaja);
  });
});
