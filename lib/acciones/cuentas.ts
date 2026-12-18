import { cuentasDe } from "../cuentas";
import type { Estado } from "../tipos";

export const MAX_CUENTA = 30;
export type ResultadoCuenta = { ok: true; estado: Estado } | { ok: false; errores: { cuenta?: string } };

/** Una cuenta más donde entran transferencias (S7). */
export function agregarCuenta(e: Estado, nombre: string): ResultadoCuenta {
  const cuenta = nombre.trim();
  if (cuenta === "") return { ok: false, errores: { cuenta: "Escribí el nombre de la cuenta." } };
  if (cuenta.length > MAX_CUENTA) return { ok: false, errores: { cuenta: `Hasta ${MAX_CUENTA} letras.` } };
  const igual = cuentasDe(e).find((c) => c.toLowerCase() === cuenta.toLowerCase());
  if (igual) return { ok: false, errores: { cuenta: `«${igual}» ya está.` } };
  return { ok: true, estado: { ...e, cuentas: [...cuentasDe(e), cuenta] } };
}

/** Deja de ofrecerse al cobrar. Lo ya cobrado en ella sigue a su nombre. */
export const quitarCuenta = (e: Estado, nombre: string): Estado => ({ ...e, cuentas: cuentasDe(e).filter((c) => c !== nombre) });

/** «Deshacer» después de quitar una: vuelven las cuentas como estaban. */
export const restaurarCuentas = (e: Estado, cuentas: string[]): Estado => ({ ...e, cuentas });
