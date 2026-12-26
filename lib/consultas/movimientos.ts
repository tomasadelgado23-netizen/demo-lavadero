import { inicioDelDia, pesos } from "../formato";
import type { Estado, Gasto, Lavado, LocalId } from "../tipos";
import { cierreDelDia, cobradosHoy, gastosConjuntosDeHoy, gastosDeHoy, sinCobrar, type CierreLocal } from "./caja";

/** La caja de hoy de un local: la misma cuenta que el reporte de las 21. */
export const cajaDelLocal = (e: Estado, local: LocalId): CierreLocal =>
  cierreDelDia(e).locales.find((l) => l.local === local) ?? cierreDelDia(e).locales[0];

/**
 * Una fila de «Movimientos de hoy» (S23). `tocaLaCaja`: entra o sale del
 * efectivo del local (un cobro en efectivo o un gasto del local en efectivo).
 * Un gasto `conjunto` es de los dos locales: no toca ninguna caja (S33).
 */
export type Movimiento =
  | { tipo: "cobro"; id: string; hora: number; monto: number; tocaLaCaja: boolean; lavado: Lavado }
  | { tipo: "gasto"; id: string; hora: number; monto: number; tocaLaCaja: boolean; conjunto: boolean; gasto: Gasto };

export const FILTROS = ["todo", "cobros", "gastos", "efectivo"] as const;
export type FiltroMovimientos = (typeof FILTROS)[number];

/** Los cobros y los gastos de hoy del local, más los de los dos locales, el último arriba. */
export function movimientosDeHoy(e: Estado, local: LocalId): Movimiento[] {
  const cobros = cobradosHoy(e, local).map((l): Movimiento => ({
    tipo: "cobro", id: l.id, hora: l.cobro?.hora ?? 0, monto: l.importe, tocaLaCaja: l.cobro?.medio === "efectivo", lavado: l,
  }));
  const gastos = [...gastosDeHoy(e, local), ...gastosConjuntosDeHoy(e)].map((g): Movimiento => {
    const conjunto = g.local === "ambos";
    return { tipo: "gasto", id: g.id, hora: g.hora, monto: g.monto, tocaLaCaja: !conjunto && g.medio === "efectivo", conjunto, gasto: g };
  });
  return [...cobros, ...gastos].toSorted((a, b) => b.hora - a.hora);
}

export const filtrarMovimientos = (movs: Movimiento[], filtro: FiltroMovimientos) =>
  movs.filter(
    (m) =>
      filtro === "todo" ||
      (filtro === "cobros" && m.tipo === "cobro") ||
      (filtro === "gastos" && m.tipo === "gasto") ||
      (filtro === "efectivo" && m.tocaLaCaja),
  );

/** Cuántos hay en cada filtro, para los botones. */
export const cuentasPorFiltro = (movs: Movimiento[]) =>
  Object.fromEntries(FILTROS.map((f) => [f, filtrarMovimientos(movs, f).length])) as Record<FiltroMovimientos, number>;

/** Las cuatro cifras de arriba de Caja: facturado = cobrado hoy + lo de hoy que falta cobrar (S6); la deuda de otros días está solo en `porCobrar` (`deOtrosDias`: cuántos autos). Sin comparar con la semana pasada (S19). */
export function cifrasDeCaja(e: Estado, local: LocalId) {
  const c = cajaDelLocal(e, local);
  const pendientes = sinCobrar(e, local);
  const deHoy = pendientes.filter((l) => (l.listo ?? 0) >= inicioDelDia(e.ahora));
  return {
    facturado: c.cobrado + deHoy.reduce((t, l) => t + l.importe, 0),
    autos: cobradosHoy(e, local).length + deHoy.length,
    cobrado: c.cobrado,
    efectivo: c.porMedio.efectivo,
    porCobrar: c.porCobrar,
    autosSinCobrar: pendientes.length,
    deOtrosDias: pendientes.length - deHoy.length,
    gastos: c.gastos,
    gastosEfectivo: c.gastosEfectivo,
    conjuntos: cierreDelDia(e).conjuntos,
  };
}

export type EstadoDeLaCaja = {
  enCaja: number;
  estado: "nada" | "sinContar" | "faltaContar" | "recontar" | "coincide" | "sobran" | "faltan";
  /** Lo que dice la barra al lado del efectivo: nunca solo el color. */
  texto: string;
  /** El botón de la barra cerrada; sin efectivo en el día no hay nada que contar. */
  boton: string | null;
  alerta: boolean;
};

/** La barra de abajo de Caja: el efectivo en caja y cómo está el conteo, con las reglas del cierre (S6). */
export function estadoDeLaCaja(e: Estado, local: LocalId): EstadoDeLaCaja {
  const c = cajaDelLocal(e, local);
  const { enCaja, arqueo } = c;
  const de = (estado: EstadoDeLaCaja["estado"], texto: string, boton: string | null, alerta: boolean) => ({ enCaja, estado, texto, boton, alerta });
  if (!arqueo) {
    if (c.faltaContar) return de("faltaContar", "todavía no contó la caja", "Contar la caja", true);
    const movio = c.porMedio.efectivo > 0 || c.gastosEfectivo > 0;
    return movio ? de("sinContar", "sin contar", "Contar la caja", false) : de("nada", "nada que contar hoy", null, false);
  }
  if (arqueo.cambioDespues) return de("recontar", "cambió el efectivo después de contar", "Volvé a contar", true);
  const d = arqueo.diferencia;
  if (d === 0) return de("coincide", "Coincide", "Ver detalle", false);
  return de(d < 0 ? "faltan" : "sobran", `${d < 0 ? "Faltan" : "Sobran"} ${pesos(Math.abs(d))}`, "Ver detalle", true);
}
