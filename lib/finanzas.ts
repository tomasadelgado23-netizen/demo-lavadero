// ============================================================
// Finanzas — lo que ganó el lavadero en un período
// ============================================================
//
// Ingreso es lo cobrado, el día que se cobró: la misma regla que Caja. Por eso
// «Hoy» da peso por peso lo mismo que la caja del día, y el reporte de las 21
// no puede contradecir a esta pantalla. Gasto es todo lo cargado, se pague en
// efectivo o no. Los sueldos pagados desde Caja van aparte de los gastos y se
// restan una sola vez: la ganancia es «después de los gastos y los sueldos
// cargados», y la pantalla lo dice.
//
// Los gastos conjuntos (de los dos locales, S33) no se reparten: no cuentan en
// ningún local y en «Los dos» van una vez, en su propio apartado, sumados al
// total de gastos.

import { esSueldo, gastosPorTipo, porCobrarDe } from "./consultas/caja";
import { transferenciasPorCuenta, type MontoCuenta } from "./cuentas";
import { DIA, inicioDelDia } from "./formato";
import { CATEGORIAS_EN_ORDEN, MEDIOS, nombreMedio } from "./negocio";
import type { CategoriaId, Estado, Gasto, LocalId, TipoGasto } from "./tipos";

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
  /** Sin los sueldos. */
  gastos: number;
  sueldos: number;
  ganancia: number;
  /** Autos cobrados en el período. */
  autos: number;
  /** Lo que se debe ahora, igual en cualquier período y que en Caja (QA final, S1): no es ingreso hasta que se cobra. */
  porCobrar: number;
  porMedio: { id: string; nombre: string; monto: number }[];
  /** Las transferencias por cuenta (S7). */
  porCuenta: MontoCuenta[];
  /** Los gastos de los locales por tipo, sin los conjuntos (van aparte). */
  porCategoria: Record<CategoriaId, number>;
  /** Gastos del día y costos fijos (S8), con los conjuntos: suman `gastos`. */
  porTipo: Record<TipoGasto, number>;
  /** Gastos conjuntos: solo en «Los dos». Ya están sumados en `gastos`. */
  conjuntos: { total: number; gastos: Gasto[] };
};

/** Los cobros, los gastos y los sueldos del período, del local o de los dos. */
function delPeriodo(e: Estado, local: LocalOAmbos, periodo: Periodo) {
  const desde = inicioDelPeriodo(e.ahora, periodo);
  // Hasta el fin de hoy, como Caja: un gasto o un cobro recién hecho lleva la hora
  // del comando, que puede ir unos segundos adelante del reloj de la pantalla
  // (lo mira cada 15 s). Cortar en `ahora` lo dejaba en $0 hasta recargar (QA 23/12, S10).
  const hasta = inicioDelDia(e.ahora) + DIA;
  const enPeriodo = (hora: number) => hora >= desde && hora < hasta;
  const delLocal = (x: { local: LocalId }) => local === "ambos" || x.local === local;

  const cobrados = e.lavados.filter((l) => delLocal(l) && l.cobro && enPeriodo(l.cobro.hora));
  const enElPeriodo = e.gastos.filter((g) => enPeriodo(g.hora) && !esSueldo(g));
  const sueldos = e.gastos.filter(esSueldo).filter((g) => enPeriodo(g.hora) && delLocal(g));
  const gastos = enElPeriodo.filter((g) => g.local !== "ambos" && delLocal({ local: g.local }));
  const conjuntos = local === "ambos" ? enElPeriodo.filter((g) => g.local === "ambos") : [];
  return { desde, hasta, cobrados, gastos, conjuntos, sueldos };
}

/** `null`: ese día no hubo cobros, gastos ni sueldos. */
export type GananciaDelDia = { dia: number; ganancia: number | null };

/** La ganancia de cada día del período, hasta hoy (S12): suma lo mismo que `finanzas().ganancia`. */
export function gananciaPorDia(e: Estado, local: LocalOAmbos, periodo: Periodo): GananciaDelDia[] {
  const { desde, hasta, cobrados, gastos, conjuntos, sueldos } = delPeriodo(e, local, periodo);
  const porDia = new Map<number, number>();
  const sumar = (hora: number, monto: number) => porDia.set(inicioDelDia(hora), (porDia.get(inicioDelDia(hora)) ?? 0) + monto);
  for (const l of cobrados) if (l.cobro) sumar(l.cobro.hora, l.importe);
  for (const g of [...gastos, ...conjuntos, ...sueldos]) sumar(g.hora, -g.monto);
  return Array.from({ length: (hasta - desde) / DIA }, (_, i) => {
    const dia = desde + i * DIA;
    return { dia, ganancia: porDia.get(dia) ?? null };
  });
}

export function finanzas(e: Estado, local: LocalOAmbos, periodo: Periodo): Finanzas {
  const { desde, cobrados, gastos, conjuntos, sueldos } = delPeriodo(e, local, periodo);
  const sumar = (lista: Gasto[]) => lista.reduce((t, g) => t + g.monto, 0);
  const ingresos = cobrados.reduce((t, l) => t + l.importe, 0);
  const totalGastos = sumar(gastos) + sumar(conjuntos);
  const totalSueldos = sumar(sueldos);

  return {
    desde,
    ingresos,
    gastos: totalGastos,
    sueldos: totalSueldos,
    ganancia: ingresos - totalGastos - totalSueldos,
    autos: cobrados.length,
    porCobrar: porCobrarDe(e, local === "ambos" ? undefined : local).total,
    porMedio: MEDIOS.map((id) => ({
      id,
      nombre: nombreMedio(id),
      monto: cobrados.filter((l) => l.cobro?.medio === id).reduce((t, l) => t + l.importe, 0),
    })),
    porCuenta: transferenciasPorCuenta(e, cobrados),
    porCategoria: Object.fromEntries(
      CATEGORIAS_EN_ORDEN.map((c) => [c, sumar(gastos.filter((g) => g.categoria === c))]),
    ) as Record<CategoriaId, number>,
    porTipo: gastosPorTipo([...gastos, ...conjuntos]),
    conjuntos: { total: sumar(conjuntos), gastos: conjuntos.toReversed() },
  };
}
