import { pesos } from "../formato";
import type { Estado, Gasto, Lavado, LocalId, Sueldo } from "../tipos";
import { cierreDelDia, cobradosHoy, gastosConjuntosDeHoy, gastosDeHoy, sueldosDeHoy, type CierreLocal } from "./caja";

/** La caja de hoy de un local: la misma cuenta que el reporte de las 21. */
export const cajaDelLocal = (e: Estado, local: LocalId): CierreLocal =>
  cierreDelDia(e).locales.find((l) => l.local === local) ?? cierreDelDia(e).locales[0];

/** Una fila de «Movimientos» (S23). Un gasto `conjunto` es de los dos locales: no toca ninguna caja (S33). */
export type Movimiento =
  | { tipo: "cobro"; id: string; hora: number; monto: number; lavado: Lavado }
  | { tipo: "gasto"; id: string; hora: number; monto: number; conjunto: boolean; gasto: Gasto }
  | { tipo: "sueldo"; id: string; hora: number; monto: number; conjunto: false; gasto: Sueldo };

export type FiltroMovimientos = "todo" | "cobros" | "gastos" | "sueldos";
const DEL_FILTRO = { cobros: "cobro", gastos: "gasto", sueldos: "sueldo" } as const;

/** Los cobros, los gastos y los sueldos de hoy del local, más los de los dos locales, el último arriba. */
export function movimientosDeHoy(e: Estado, local: LocalId): Movimiento[] {
  const cobros = cobradosHoy(e, local).map((l): Movimiento => ({
    tipo: "cobro", id: l.id, hora: l.cobro?.hora ?? 0, monto: l.importe, lavado: l,
  }));
  const gastos = [...gastosDeHoy(e, local), ...gastosConjuntosDeHoy(e)].map((g): Movimiento => {
    const conjunto = g.local === "ambos";
    return { tipo: "gasto", id: g.id, hora: g.hora, monto: g.monto, conjunto, gasto: g };
  });
  const sueldos = sueldosDeHoy(e, local).map((g): Movimiento => ({ tipo: "sueldo", id: g.id, hora: g.hora, monto: g.monto, conjunto: false, gasto: g }));
  return [...cobros, ...gastos, ...sueldos].toSorted((a, b) => b.hora - a.hora);
}

export const filtrarMovimientos = (movs: Movimiento[], filtro: FiltroMovimientos) =>
  movs.filter((m) => filtro === "todo" || m.tipo === DEL_FILTRO[filtro]);

export type EstadoDeLaCaja = {
  enCaja: number;
  estado: "nada" | "sinContar" | "faltaContar" | "recontar" | "coincide" | "sobran" | "faltan";
  /** Lo que dice al lado del efectivo, nunca solo el color. `null`: no hay nada que decir. */
  texto: string | null;
  /** Abre la hoja del conteo; sin efectivo en el día no hay nada que contar. */
  boton: string | null;
  alerta: boolean;
};

/** Arriba de Caja: el efectivo en caja y cómo está el conteo, con las reglas del cierre (S6). */
export function estadoDeLaCaja(e: Estado, local: LocalId): EstadoDeLaCaja {
  const c = cajaDelLocal(e, local);
  const { enCaja, arqueo } = c;
  const de = (estado: EstadoDeLaCaja["estado"], texto: string | null, boton: string | null, alerta: boolean) => ({ enCaja, estado, texto, boton, alerta });
  if (!arqueo) {
    if (c.faltaContar) return de("faltaContar", "Falta contar", "Contar la caja", true);
    const movio = c.porMedio.efectivo > 0 || c.gastosEfectivo > 0 || c.sueldosEfectivo > 0;
    return movio ? de("sinContar", null, "Contar la caja", false) : de("nada", null, null, false);
  }
  if (arqueo.cambioDespues) return de("recontar", "Volvé a contar", "Contar la caja", true);
  const d = arqueo.diferencia;
  if (d === 0) return de("coincide", "Coincide", "Ver conteo", false);
  return de(d < 0 ? "faltan" : "sobran", `${d < 0 ? "Faltan" : "Sobran"} ${pesos(Math.abs(d))}`, "Ver conteo", true);
}
