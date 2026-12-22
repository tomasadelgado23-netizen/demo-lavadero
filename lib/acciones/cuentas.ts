import { cuentasDe } from "../cuentas";
import type { Estado } from "../tipos";

export const MAX_CUENTA = 30;
export type ResultadoCuenta = { ok: true; estado: Estado } | { ok: false; errores: { cuenta?: string } };

/** El nombre limpio, o por qué no sirve. `excepto`: la cuenta que se está editando, que no cuenta como repetida. */
function validarNombre(e: Estado, nombre: string, excepto?: string): { cuenta: string } | { error: string } {
  const cuenta = nombre.trim();
  if (cuenta === "") return { error: "Escribí el nombre de la cuenta." };
  if (cuenta.length > MAX_CUENTA) return { error: `Hasta ${MAX_CUENTA} letras.` };
  const igual = cuentasDe(e).find((c) => c !== excepto && c.toLowerCase() === cuenta.toLowerCase());
  if (igual) return { error: `«${igual}» ya está.` };
  return { cuenta };
}

/** Una cuenta más donde entran transferencias (S7). */
export function agregarCuenta(e: Estado, nombre: string): ResultadoCuenta {
  const v = validarNombre(e, nombre);
  if ("error" in v) return { ok: false, errores: { cuenta: v.error } };
  return { ok: true, estado: { ...e, cuentas: [...cuentasDe(e), v.cuenta] } };
}

/**
 * Otro nombre para una cuenta: queda en su lugar, y lo ya cobrado en ella pasa
 * al nombre nuevo, así Caja y Finanzas lo siguen sumando junto.
 */
export function editarCuenta(e: Estado, anterior: string, nueva: string): ResultadoCuenta {
  if (!cuentasDe(e).includes(anterior)) return { ok: false, errores: { cuenta: "Esa cuenta ya no está." } };
  const v = validarNombre(e, nueva, anterior);
  if ("error" in v) return { ok: false, errores: { cuenta: v.error } };
  if (v.cuenta === anterior) return { ok: false, errores: { cuenta: "Ya se llama así." } };
  // Una cuenta quitada deja sus cobros a su nombre: renombrar otra a ese nombre mezclaría las dos historias.
  const usada = e.lavados.find((l) => l.cobro?.cuenta && l.cobro.cuenta !== anterior && l.cobro.cuenta.toLowerCase() === v.cuenta.toLowerCase())?.cobro?.cuenta;
  if (usada) return { ok: false, errores: { cuenta: `«${usada}» ya tiene cobros de antes. Elegí otro nombre.` } };
  return {
    ok: true,
    estado: {
      ...e,
      cuentas: cuentasDe(e).map((c) => (c === anterior ? v.cuenta : c)),
      lavados: e.lavados.map((l) => (l.cobro?.cuenta === anterior ? { ...l, cobro: { ...l.cobro, cuenta: v.cuenta } } : l)),
    },
  };
}

/** Deja de ofrecerse al cobrar. Lo ya cobrado en ella sigue a su nombre. */
export const quitarCuenta = (e: Estado, nombre: string): Estado => ({ ...e, cuentas: cuentasDe(e).filter((c) => c !== nombre) });

/** «Deshacer» después de quitar una: vuelven las cuentas como estaban. */
export const restaurarCuentas = (e: Estado, cuentas: string[]): Estado => ({ ...e, cuentas });
