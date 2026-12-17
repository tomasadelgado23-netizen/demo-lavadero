import { cuentasDe } from "../cuentas";
import { esMedio } from "../negocio";
import type { Estado, Lavado, MedioId } from "../tipos";

/**
 * El cliente pagó un auto ya terminado. Solo una vez, y con uno de los medios
 * fijos. Una transferencia puede decir a qué cuenta entró (S7): tiene que ser
 * una de las cargadas; con otro medio, la cuenta no se guarda.
 */
export function cobrar(e: Estado, lavadoId: string, medio: MedioId, cuenta?: string): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado || lavado.listo === null || lavado.cobro || !esMedio(medio)) return e;
  const conCuenta = medio === "transferencia" && cuenta !== undefined;
  if (conCuenta && !cuentasDe(e).includes(cuenta)) return e;
  const cobro: NonNullable<Lavado["cobro"]> = conCuenta ? { medio, hora: e.ahora, cuenta } : { medio, hora: e.ahora };
  return { ...e, lavados: e.lavados.map((l) => (l.id === lavadoId ? { ...l, cobro } : l)) };
}

/** El encargado tocó el medio equivocado: el auto vuelve a «Falta cobrar». */
export function deshacerCobro(e: Estado, lavadoId: string): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado?.cobro) return e;
  return { ...e, lavados: e.lavados.map((l) => (l.id === lavadoId ? { ...l, cobro: null } : l)) };
}
