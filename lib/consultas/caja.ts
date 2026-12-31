import { DIA, MINUTO, inicioDelDia } from "../formato";
import { CATEGORIAS_EN_ORDEN, HORA_REPORTE, LOCALES, MEDIOS, nombreMedio } from "../negocio";
import { transferenciasPorCuenta, type MontoCuenta } from "../cuentas";
import type { CategoriaId, Estado, Gasto, Lavado, LocalId, MedioId, Sueldo, TipoGasto } from "../tipos";

const esDeHoy = (e: Estado, hora: number) => hora >= inicioDelDia(e.ahora) && hora < inicioDelDia(e.ahora) + DIA;

/** Sin `local`, de los dos. */
const enLocal = (local?: LocalId) => (x: { local: LocalId | "ambos" }) => local === undefined || x.local === local;

/**
 * Terminados que todavía no se pagaron, de hoy o de antes (QA final, S1): siguen
 * hasta que se cobran o se anulan. Nunca de un día posterior: un cierre atrasado mira
 * el día que cierra. El que salió primero, primero. Con `local`, solo los de ese local.
 */
export const sinCobrar = (e: Estado, local?: LocalId) =>
  e.lavados
    .filter(enLocal(local))
    .filter((l) => l.listo !== null && !l.cobro && l.listo < inicioDelDia(e.ahora) + DIA)
    .sort((a, b) => (a.listo ?? 0) - (b.listo ?? 0));

/** Cuántos autos faltan cobrar y cuánto suman: el título de «Falta cobrar» en Caja. Es lo pendiente, no plata que entró. */
export function porCobrarDe(e: Estado, local?: LocalId) {
  const lista = sinCobrar(e, local);
  return { autos: lista.length, total: lista.reduce((t, l) => t + l.importe, 0) };
}

/** Los autos cobrados hoy, el último cobro arriba: para corregir un toque equivocado. Con `local`, solo los de ese local. */
export const cobradosHoy = (e: Estado, local?: LocalId) =>
  e.lavados
    .filter(enLocal(local))
    .filter((l) => l.cobro && esDeHoy(e, l.cobro.hora))
    .sort((a, b) => (b.cobro?.hora ?? 0) - (a.cobro?.hora ?? 0));

/** Un sueldo pagado desde Caja (sueldos, S4): está en `e.gastos`, pero ningún total de gastos lo cuenta. */
export const esSueldo = (g: Gasto): g is Sueldo => g.sueldo !== undefined;

/** Los gastos de hoy, sin los sueldos, el último arriba. Con `local`, solo los de ese local (sin los conjuntos). */
export const gastosDeHoy = (e: Estado, local?: LocalId) =>
  e.gastos.filter(enLocal(local)).filter((g) => !esSueldo(g) && esDeHoy(e, g.hora)).toReversed();

/** Los sueldos pagados hoy, el último arriba. Con `local`, solo los de ese local. */
export const sueldosDeHoy = (e: Estado, local?: LocalId): Sueldo[] =>
  e.gastos.filter(esSueldo).filter(enLocal(local)).filter((g) => esDeHoy(e, g.hora)).toReversed();

/** Los gastos conjuntos de hoy, el último arriba: de los dos locales, no salen de ninguna caja (S33). */
/** Un gasto cargado antes de S8 no tiene tipo: es del día. */
export const tipoDeGasto = (g: Gasto): TipoGasto => g.tipo ?? "diario";

/** Lo gastado del día y en costos fijos (S8). */
export const gastosPorTipo = (gastos: Gasto[]): Record<TipoGasto, number> => ({
  diario: gastos.filter((g) => tipoDeGasto(g) === "diario").reduce((t, g) => t + g.monto, 0),
  fijo: gastos.filter((g) => tipoDeGasto(g) === "fijo").reduce((t, g) => t + g.monto, 0),
});

export const gastosConjuntosDeHoy = (e: Estado) => gastosDeHoy(e).filter((g) => g.local === "ambos");

export type CierreLocal = {
  local: LocalId;
  /** Los cuatro medios con su nombre, en el orden en que se muestran. */
  medios: { id: MedioId; nombre: string }[];
  porMedio: Record<MedioId, number>;
  /** Las transferencias por cuenta (S7): suman `porMedio.transferencia`. */
  porCuenta: MontoCuenta[];
  cobrado: number;
  gastos: number;
  /** Los gastos pagados con la plata de la caja. */
  gastosEfectivo: number;
  /** «Pagado sin efectivo»: transferencia o tarjeta. Es gasto, pero no sale de la caja. */
  sinEfectivo: number;
  porCategoria: Record<CategoriaId, number>;
  /** Gastos del día y costos fijos (S8): suman `gastos`. */
  porTipo: Record<TipoGasto, number>;
  /** Los sueldos pagados, aparte de `gastos` (sueldos, S4). */
  sueldos: number;
  /** Los que salieron de la caja. */
  sueldosEfectivo: number;
  /** Efectivo cobrado menos los gastos y los sueldos en efectivo. */
  enCaja: number;
  /** Lo que se debe ahora, también de otros días: pendiente, no está en la caja. */
  porCobrar: number;
  arqueo: ArqueoDelDia | null;
  /**
   * Ya son las 21, el local movió efectivo hoy y no contó la caja. Antes de las
   * 21 el día sigue; sin efectivo en todo el día no hay nada que contar.
   */
  faltaContar: boolean;
};
/** El arqueo de hoy, con el esperado del momento. */
export type ArqueoDelDia = {
  contado: number;
  nota: string | null;
  hora: number;
  /** Contado menos efectivo en caja: negativo si falta. */
  diferencia: number;
  /** La diferencia que había al contar; `null` en los conteos de antes, que no la guardaban. */
  alContar: number | null;
  /** Cambió el efectivo después de contar (un cobro, un gasto o una corrección): hay que volver a contar. */
  cambioDespues: boolean;
};
/**
 * Los totales suman solo lo de cada local. `conjuntos`: los gastos conjuntos de
 * hoy, aparte; no están en `gastos` ni en el efectivo en caja (S33).
 */
export type Cierre = Omit<CierreLocal, "local" | "arqueo" | "faltaContar"> & { locales: CierreLocal[]; conjuntos: number };

/** La caja de hoy, calculada solo desde los cobros, los gastos y los sueldos cargados. */
export function cierreDelDia(e: Estado): Cierre {
  const hoy = (hora: number) => esDeHoy(e, hora);
  const sumar = (lavados: Lavado[]) => lavados.reduce((t, l) => t + l.importe, 0);
  const listaMedios = MEDIOS.map((id) => ({ id, nombre: nombreMedio(id) }));

  const locales = LOCALES.map((local): CierreLocal => {
    const delLocal = e.lavados.filter((l) => l.local === local);
    const cobrados = delLocal.filter((l) => l.cobro && hoy(l.cobro.hora));
    const porMedio = Object.fromEntries(
      MEDIOS.map((m) => [m, sumar(cobrados.filter((l) => l.cobro?.medio === m))]),
    ) as Record<MedioId, number>;
    const gastosLocal = gastosDeHoy(e).filter((g) => g.local === local);
    const gastar = (gastos: Gasto[]) => gastos.reduce((t, g) => t + g.monto, 0);
    const gastosEfectivo = gastar(gastosLocal.filter((g) => g.medio === "efectivo"));
    const porCategoria = Object.fromEntries(
      CATEGORIAS_EN_ORDEN.map((c) => [c, gastar(gastosLocal.filter((g) => g.categoria === c))]),
    ) as Record<CategoriaId, number>;
    const sueldosLocal = sueldosDeHoy(e, local);
    const sueldosEfectivo = gastar(sueldosLocal.filter((g) => g.medio === "efectivo"));
    const enCaja = porMedio.efectivo - gastosEfectivo - sueldosEfectivo;
    const contado = e.arqueos.find((a) => a.local === local && hoy(a.hora));
    const movioEfectivo = porMedio.efectivo > 0 || gastosEfectivo > 0 || sueldosEfectivo > 0;
    const cerro = e.ahora >= inicioDelDia(e.ahora) + HORA_REPORTE * MINUTO;
    const arqueo = contado
      ? {
          contado: contado.contado,
          nota: contado.nota,
          hora: contado.hora,
          diferencia: contado.contado - enCaja,
          alContar: contado.esperado === undefined ? null : contado.contado - contado.esperado,
          cambioDespues:
            (contado.esperado !== undefined && contado.esperado !== enCaja) ||
            cobrados.some((l) => l.cobro?.medio === "efectivo" && l.cobro.hora > contado.hora) ||
            [...gastosLocal, ...sueldosLocal].some((g) => g.medio === "efectivo" && g.hora > contado.hora),
        }
      : null;
    return {
      local,
      medios: listaMedios,
      porMedio,
      porCuenta: transferenciasPorCuenta(e, cobrados),
      cobrado: sumar(cobrados),
      gastos: gastar(gastosLocal),
      gastosEfectivo,
      sinEfectivo: gastar(gastosLocal) - gastosEfectivo,
      porCategoria,
      porTipo: gastosPorTipo(gastosLocal),
      sueldos: gastar(sueldosLocal),
      sueldosEfectivo,
      enCaja,
      porCobrar: sumar(sinCobrar(e, local)),
      arqueo,
      faltaContar: !contado && cerro && movioEfectivo,
    };
  });

  const total = (f: (c: CierreLocal) => number) => locales.reduce((t, c) => t + f(c), 0);
  return {
    locales,
    medios: listaMedios,
    porMedio: Object.fromEntries(MEDIOS.map((m) => [m, total((c) => c.porMedio[m])])) as Record<MedioId, number>,
    porCuenta: transferenciasPorCuenta(e, e.lavados.filter((l) => l.cobro && hoy(l.cobro.hora))),
    cobrado: total((c) => c.cobrado),
    gastos: total((c) => c.gastos),
    gastosEfectivo: total((c) => c.gastosEfectivo),
    sinEfectivo: total((c) => c.sinEfectivo),
    porCategoria: Object.fromEntries(
      CATEGORIAS_EN_ORDEN.map((k) => [k, total((c) => c.porCategoria[k])]),
    ) as Record<CategoriaId, number>,
    porTipo: { diario: total((c) => c.porTipo.diario), fijo: total((c) => c.porTipo.fijo) },
    sueldos: total((c) => c.sueldos),
    sueldosEfectivo: total((c) => c.sueldosEfectivo),
    enCaja: total((c) => c.enCaja),
    porCobrar: total((c) => c.porCobrar),
    conjuntos: gastosConjuntosDeHoy(e).reduce((t, g) => t + g.monto, 0),
  };
}
