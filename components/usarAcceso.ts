import { useSyncExternalStore } from "react";
import { CLAVE_ACCESO, rolGuardado } from "@/lib/acceso";
import type { Rol } from "@/lib/tipos";

/** Quién entró (S10). Va en la pestaña, como el estado de la demo: sobrevive a recargar. Protección de demo, no seguridad. */
let actual: Rol | null | undefined;
const oyentes = new Set<() => void>();

function leer(): Rol | null {
  if (actual !== undefined) return actual;
  try {
    actual = rolGuardado(sessionStorage.getItem(CLAVE_ACCESO));
  } catch {
    actual = null;
  }
  return actual;
}

function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  return () => void oyentes.delete(avisar);
}

/** Entrar con un rol, o `null` para salir y volver a «Entrar». */
export function guardarRol(rol: Rol | null) {
  actual = rol;
  try {
    if (rol === null) sessionStorage.removeItem(CLAVE_ACCESO);
    else sessionStorage.setItem(CLAVE_ACCESO, String(rol));
  } catch {
    // Sin permiso: se acuerda mientras la página esté abierta.
  }
  oyentes.forEach((avisar) => avisar());
}

/** `undefined` en el servidor y al hidratar: todavía no se leyó lo guardado. */
export const useRol = () => useSyncExternalStore<Rol | null | undefined>(suscribir, leer, () => undefined);
