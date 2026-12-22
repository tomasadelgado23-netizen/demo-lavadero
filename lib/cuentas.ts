import type { Estado, Lavado, MedioId } from "./tipos";

/** Sin cuentas cargadas en Ajustes, las del lavadero (S7). */
export const CUENTAS_POR_DEFECTO = ["Santander", "Mercado Pago"];
/** Las transferencias cobradas sin elegir cuenta (antes de S7, o sin cuentas cargadas). */
export const SIN_CUENTA = "Sin cuenta";

export const cuentasDe = (e: Estado): string[] => e.cuentas ?? CUENTAS_POR_DEFECTO;

/** QA 23/12, S3: sin cuentas cargadas, «Transferencia» no cobra de un toque: pregunta antes. */
export const pideConfirmarSinCuenta = (medio: MedioId, cuentas: string[]) => medio === "transferencia" && cuentas.length === 0;
export const PREGUNTA_SIN_CUENTAS = "No hay cuentas cargadas. ¿Cobrar igual sin cuenta?";
export const AYUDA_SIN_CUENTAS = "Las cuentas se cargan en Ajustes → Cuentas.";

export type MontoCuenta = { cuenta: string; monto: number };

/**
 * Las transferencias cobradas, por cuenta: para controlar que cada una coincida
 * con el banco. Las cuentas cargadas siempre, aunque den cero; una cuenta ya
 * quitada o «Sin cuenta», solo si hay plata.
 */
export function transferenciasPorCuenta(e: Estado, cobrados: Lavado[]): MontoCuenta[] {
  const sumas = new Map<string, number>(cuentasDe(e).map((c) => [c, 0]));
  for (const l of cobrados) {
    if (l.cobro?.medio !== "transferencia") continue;
    const cuenta = l.cobro.cuenta ?? SIN_CUENTA;
    sumas.set(cuenta, (sumas.get(cuenta) ?? 0) + l.importe);
  }
  const sin = sumas.get(SIN_CUENTA);
  sumas.delete(SIN_CUENTA);
  const lista = [...sumas].map(([cuenta, monto]) => ({ cuenta, monto }));
  return sin ? [...lista, { cuenta: SIN_CUENTA, monto: sin }] : lista;
}
