import { describe, expect, it } from "vitest";
import { anularGasto, arquear, cargarGasto, cerrarDia, editarGasto, type DatosGasto } from "./acciones";
import { cierreDelDia, gastosConjuntosDeHoy, gastosDeHoy } from "./consultas";
import { finanzas } from "./finanzas";
import { crearSemilla } from "./semilla";
import type { Estado } from "./tipos";

const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);

const CONTADOR: DatosGasto = { local: "ambos", concepto: "Contador", monto: "$ 80.000", medio: "efectivo", categoria: "servicios" };

function conGasto(e: Estado, datos: DatosGasto = CONTADOR) {
  const r = cargarGasto(e, datos);
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, id: r.estado.gastos.at(-1)!.id };
}

describe("gastos conjuntos (S33)", () => {
  it("se carga una vez, para los dos locales", () => {
    const { e, id } = conGasto(nuevo());
    expect(e.gastos.filter((g) => g.id === id)).toEqual([
      expect.objectContaining({ local: "ambos", concepto: "Contador", monto: 80000, medio: "efectivo", categoria: "servicios" }),
    ]);
  });

  it("aunque sea en efectivo, no sale de la caja de ningún local ni cuenta en sus gastos", () => {
    const antes = cierreDelDia(nuevo());
    const despues = cierreDelDia(conGasto(nuevo()).e);
    expect(despues.locales).toEqual(antes.locales);
    expect(despues.locales.map((l) => l.enCaja)).toEqual(antes.locales.map((l) => l.enCaja));
    expect(despues.gastos).toBe(antes.gastos);
    expect(despues.gastosEfectivo).toBe(antes.gastosEfectivo);
    expect(despues.enCaja).toBe(antes.enCaja);
    expect(despues.conjuntos).toBe(80000);
    expect(antes.conjuntos).toBe(0);
  });

  it("no está en los gastos de hoy de ningún local: va aparte", () => {
    const { e, id } = conGasto(nuevo());
    expect(gastosDeHoy(e, 1).map((g) => g.id)).not.toContain(id);
    expect(gastosDeHoy(e, 2).map((g) => g.id)).not.toContain(id);
    expect(gastosConjuntosDeHoy(e).map((g) => g.id)).toEqual([id]);
    expect(gastosConjuntosDeHoy(nuevo())).toEqual([]);
  });

  it("no toca el arqueo: contado igual a lo esperado sigue sin diferencia ni «movimientos después»", () => {
    const base = nuevo();
    const esperado = cierreDelDia(base).locales[0].enCaja;
    const r = arquear(base, { local: 1, contado: String(esperado), nota: "" });
    if (!r.ok) throw new Error("no arqueó");
    const arqueo = cierreDelDia(conGasto(r.estado).e).locales[0].arqueo;
    expect(arqueo).toMatchObject({ diferencia: 0, cambioDespues: false });
  });

  it("las finanzas de cada local no lo cuentan", () => {
    const base = nuevo();
    const { e } = conGasto(base);
    for (const local of [1, 2] as const) {
      for (const periodo of ["hoy", "mes"] as const) {
        expect(finanzas(e, local, periodo)).toEqual(finanzas(base, local, periodo));
      }
    }
  });

  it("en «Los dos» va una vez, en su propio apartado, y suma en el total de gastos", () => {
    const base = nuevo();
    const { e, id } = conGasto(base);
    const antes = finanzas(base, "ambos", "hoy");
    const f = finanzas(e, "ambos", "hoy");
    expect(f.conjuntos.gastos.map((g) => g.id)).toEqual([id]);
    expect(f.conjuntos.total).toBe(80000);
    expect(f.gastos).toBe(antes.gastos + 80000);
    expect(f.ganancia).toBe(antes.ganancia - 80000);
    // Los tipos son de los gastos de los locales: el conjunto no se cuenta dos veces.
    expect(f.porCategoria).toEqual(antes.porCategoria);
    expect(finanzas(e, 1, "hoy").conjuntos).toEqual({ total: 0, gastos: [] });
  });

  it("se corrige y se anula como cualquier otro", () => {
    const base = nuevo();
    const { e, id } = conGasto(base);
    const corregido = editarGasto(e, id, { ...CONTADOR, monto: "90.000", medio: "transferencia" });
    if (!corregido.ok) throw new Error("no corrigió");
    expect(finanzas(corregido.estado, "ambos", "hoy").conjuntos.total).toBe(90000);
    expect(cierreDelDia(corregido.estado).locales).toEqual(cierreDelDia(base).locales);
    // Pasarlo a un local lo saca del apartado y lo pone en la caja de ese local.
    const aUno = editarGasto(e, id, { ...CONTADOR, local: 1 });
    if (!aUno.ok) throw new Error("no corrigió");
    expect(cierreDelDia(aUno.estado).locales[0].enCaja).toBe(cierreDelDia(base).locales[0].enCaja - 80000);
    expect(gastosConjuntosDeHoy(aUno.estado)).toEqual([]);
    const anulado = anularGasto(e, id);
    expect(finanzas(anulado, "ambos", "hoy")).toEqual(finanzas(base, "ambos", "hoy"));
  });

  it("el reporte de las 21 sigue siendo uno y suma una línea con los gastos conjuntos, después de la caja de cada local", () => {
    const sin = cerrarDia(nuevo(), true);
    expect(sin.chatDueno[0].texto).not.toContain("Gastos conjuntos");
    const con = cerrarDia(conGasto(nuevo()).e, true);
    expect(con.chatDueno).toHaveLength(1);
    const lineas = con.chatDueno[0].texto.split("\n");
    const conjunto = lineas.indexOf("Gastos conjuntos: $80.000 (no salen de ninguna caja)");
    expect(conjunto).toBeGreaterThan(lineas.findLastIndex((l) => l.startsWith("Local 2: ") && l.includes(" en caja")));
    expect(lineas.filter((l) => l.startsWith("Gastos conjuntos"))).toHaveLength(1);
  });

  it("la semilla trae gastos conjuntos en el mes, para que el apartado no esté vacío", () => {
    const e = nuevo();
    expect(finanzas(e, "ambos", "mes").conjuntos.gastos.length).toBeGreaterThanOrEqual(1);
    expect(finanzas(e, 1, "mes").conjuntos.total).toBe(0);
  });
});
