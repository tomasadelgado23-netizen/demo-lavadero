import { SIN_CUENTA } from "./cuentas";
import { finanzas, gananciaPorDia, type Finanzas, type GananciaDelDia, type LocalOAmbos, type Periodo } from "./finanzas";
import { diaCorto, fechaLarga, hora, inicioDelDia } from "./formato";
import { CATEGORIAS, CATEGORIAS_EN_ORDEN, nombreLocal, nombreMedio } from "./negocio";
import type { Estado } from "./tipos";

/** `detalle`: en la pantalla, el título de la fila; en papel, abajo del texto. */
export type FilaMonto = { clave: string; texto: string; monto: number; detalle?: string };

/** «Los dos locales» o el nombre del local. */
export const nombreDeLocales = (e: Estado, local: LocalOAmbos) => (local === "ambos" ? "Los dos locales" : nombreLocal(e, local));

/** Los ingresos por medio, sin los que están en $0. La transferencia, por cuenta (S7): las cuentas suman lo mismo que el medio. */
export const filasDeIngresos = (f: Finanzas): FilaMonto[] =>
  f.porMedio
    .flatMap((m): FilaMonto[] =>
      m.id === "transferencia"
        ? f.porCuenta.map((c) => ({ clave: `cuenta-${c.cuenta}`, texto: c.cuenta === SIN_CUENTA ? `${m.nombre} sin cuenta` : `${m.nombre} a ${c.cuenta}`, monto: c.monto }))
        : [{ clave: m.id, texto: m.nombre, monto: m.monto }],
    )
    .filter((x) => x.monto > 0);

/** Los gastos por tipo. Los de los dos locales van de a uno: no son de ninguna caja (S33). */
export const filasDeGastos = (f: Finanzas): FilaMonto[] => [
  ...CATEGORIAS_EN_ORDEN.filter((c) => f.porCategoria[c] > 0).map((c) => ({ clave: c, texto: CATEGORIAS[c].nombre, monto: f.porCategoria[c] })),
  ...f.conjuntos.gastos.map((g) => ({
    clave: g.id,
    texto: `${g.concepto}, de los dos locales`,
    monto: g.monto,
    detalle: `${diaCorto(g.hora)}, ${CATEGORIAS[g.categoria].nombre}, ${nombreMedio(g.medio)}. No sale de ninguna caja.`,
  })),
];

export type HojaDeFinanzas = Pick<Finanzas, "ganancia" | "ingresos" | "gastos" | "sueldos" | "autos" | "porCobrar" | "porTipo"> & {
  negocio: string;
  /** Va después de «Finanzas de». */
  local: string;
  /** El día, o «Del lunes 7/12 al miércoles 9/12». */
  fecha: string;
  hora: string;
  filasIngresos: FilaMonto[];
  filasGastos: FilaMonto[];
  /** Los días con movimientos. En «Hoy», ninguno: sería repetir la ganancia. */
  porDia: GananciaDelDia[];
};

/** Finanzas para imprimir: los mismos números que la pantalla, del local y el período elegidos. */
export function hojaDeFinanzas(e: Estado, local: LocalOAmbos, periodo: Periodo): HojaDeFinanzas {
  const f = finanzas(e, local, periodo);
  const { ganancia, ingresos, gastos, sueldos, autos, porCobrar, porTipo } = f;
  return {
    ganancia, ingresos, gastos, sueldos, autos, porCobrar, porTipo,
    negocio: e.negocio,
    local: local === "ambos" ? "los dos locales" : nombreLocal(e, local),
    fecha: f.desde === inicioDelDia(e.ahora) ? fechaLarga(e.ahora) : `Del ${diaCorto(f.desde)} al ${diaCorto(e.ahora)}`,
    hora: hora(e.ahora),
    filasIngresos: filasDeIngresos(f),
    filasGastos: filasDeGastos(f),
    porDia: periodo === "hoy" ? [] : gananciaPorDia(e, local, periodo).filter((d) => d.ganancia !== null),
  };
}
