import { cuentasDe } from "../cuentas";
import { esMedio } from "../negocio";
import type { Estado, Lavado, MedioId } from "../tipos";

/**
 * El cliente pagó un auto ya terminado. Solo una vez, y con uno de los medios
 * fijos. Una transferencia puede decir a qué cuenta entró (S7): tiene que ser
 * una de las cargadas; con otro medio, la cuenta no se guarda. `importe`: el
 * total cambiado al cobrar (cola-y-carga, S4); qué valores entran lo mira `admitir`.
 */
export function cobrar(e: Estado, lavadoId: string, medio: MedioId, cuenta?: string, importe?: number): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado || lavado.listo === null || lavado.cobro || !esMedio(medio)) return e;
  const conCuenta = medio === "transferencia" && cuenta !== undefined;
  if (conCuenta && !cuentasDe(e).includes(cuenta)) return e;
  const cobro: NonNullable<Lavado["cobro"]> = conCuenta ? { medio, hora: e.ahora, cuenta } : { medio, hora: e.ahora };
  const cobrado: Lavado =
    importe === undefined || importe === lavado.importe ? { ...lavado, cobro } : { ...lavado, importe, cobro: { ...cobro, importeAntes: lavado.importe } };
  return { ...e, lavados: e.lavados.map((l) => (l.id === lavadoId ? cobrado : l)) };
}

/** El encargado tocó el medio equivocado: el auto vuelve a «Falta cobrar», con el importe de antes de cobrar. */
export function deshacerCobro(e: Estado, lavadoId: string): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado?.cobro) return e;
  const importe = lavado.cobro.importeAntes ?? lavado.importe;
  return { ...e, lavados: e.lavados.map((l) => (l.id === lavadoId ? { ...l, importe, cobro: null } : l)) };
}
