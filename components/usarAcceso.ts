import { useSyncExternalStore } from "react";
import { escribirRol, leerRol, type Almacen } from "@/lib/acceso";
import type { Rol } from "@/lib/tipos";

/** Quién entró (S10). Va en la pestaña, como el estado de la demo: sobrevive a recargar. Protección de demo, no seguridad. */
let actual: Rol | null | undefined;
const oyentes = new Set<() => void>();
// `sessionStorage` se toca recién adentro de cada llamada: si no hay o no deja, lo ataja `leerRol`/`escribirRol`.
const pestana: Almacen = {
  getItem: (k) => sessionStorage.getItem(k),
  setItem: (k, v) => sessionStorage.setItem(k, v),
  removeItem: (k) => sessionStorage.removeItem(k),
};

function leer(): Rol | null {
  if (actual === undefined) actual = leerRol(pestana);
  return actual;
}

function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  return () => void oyentes.delete(avisar);
}

/** Entrar con un rol, o `null` para salir y volver a «Entrar». */
export function guardarRol(rol: Rol | null) {
  actual = rol;
  escribirRol(pestana, rol);
  oyentes.forEach((avisar) => avisar());
}

/** `undefined` en el servidor y al hidratar: todavía no se leyó lo guardado. */
export const useRol = () => useSyncExternalStore<Rol | null | undefined>(suscribir, leer, () => undefined);
