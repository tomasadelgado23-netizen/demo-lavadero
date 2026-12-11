// ============================================================
// Finanzas — lo que ganó el lavadero en un período
// ============================================================
//
// Ingreso es lo cobrado, el día que se cobró: la misma regla que Caja. Por eso
// «Hoy» da peso por peso lo mismo que la caja del día, y el reporte de las 21
// no puede contradecir a esta pantalla. Gasto es todo lo cargado, salga del
// efectivo o de una cuenta. No hay sueldos ni alquiler: la ganancia es
// «después de los gastos cargados», y la pantalla lo dice.

import { DIA, inicioDelDia } from "./formato";
import { CATEGORIAS_EN_ORDEN, medios, nombreMedio } from "./negocio";
import type { CategoriaId, Estado, LocalId } from "./tipos";

export type Periodo = "hoy" | "semana" | "mes";
export type LocalOAmbos = LocalId | "ambos";

/** Hoy a las 0, el lunes de esta semana o el día 1 del mes. */
export function inicioDelPeriodo(ahora: number, periodo: Periodo): number {
  const dia = inicioDelDia(ahora);
  if (periodo === "hoy") return dia;
  const fecha = new Date(dia);
  if (periodo === "mes") return Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), 1);
  // getUTCDay: 0 es domingo. La semana del lavadero arranca el lunes.
  return dia - ((fecha.getUTCDay() + 6) % 7) * DIA;
}

export type Finanzas = {
  desde: number;
  ingresos: number;
  gastos: number;
  ganancia: number;
  /** Autos cobrados en el período. */
  autos: number;
  /** Terminados en el período que todavía no se cobraron: no son ingreso hasta que se cobran. */
  porCobrar: number;
  porMedio: { id: string; nombre: string; monto: number }[];
  porCategoria: Record<CategoriaId, number>;
};

export function finanzas(e: Estado, local: LocalOAmbos, periodo: Periodo): Finanzas {
  const desde = inicioDelPeriodo(e.ahora, periodo);
  const enPeriodo = (hora: number) => hora >= desde && hora <= e.ahora;
  const delLocal = (x: { local: LocalId }) => local === "ambos" || x.local === local;

  const cobrados = e.lavados.filter((l) => delLocal(l) && l.cobro && enPeriodo(l.cobro.hora));
  const gastos = e.gastos.filter((g) => delLocal(g) && enPeriodo(g.hora));
  const ingresos = cobrados.reduce((t, l) => t + l.importe, 0);
  const totalGastos = gastos.reduce((t, g) => t + g.monto, 0);

  return {
    desde,
    ingresos,
    gastos: totalGastos,
    ganancia: ingresos - totalGastos,
    autos: cobrados.length,
    porCobrar: e.lavados
      .filter((l) => delLocal(l) && l.listo !== null && !l.cobro && enPeriodo(l.listo))
      .reduce((t, l) => t + l.importe, 0),
    porMedio: medios(e).map((id) => ({
      id,
      nombre: nombreMedio(e, id),
      monto: cobrados.filter((l) => l.cobro?.medio === id).reduce((t, l) => t + l.importe, 0),
    })),
    porCategoria: Object.fromEntries(
      CATEGORIAS_EN_ORDEN.map((c) => [c, gastos.filter((g) => g.categoria === c).reduce((t, g) => t + g.monto, 0)]),
    ) as Record<CategoriaId, number>,
  };
}
