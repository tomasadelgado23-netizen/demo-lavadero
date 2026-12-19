"use client";

import { useSyncExternalStore } from "react";
import { LOCALES } from "./negocio";
import type { LocalId } from "./tipos";

/**
 * El local en el que trabaja el encargado (S32). Es de la computadora, no de la sesión:
 * va en localStorage con su propia clave, así se elige una sola vez, y una pestaña
 * nueva no lo olvida. La clave quedó con el nombre de antes: cambiarla haría elegir de nuevo.
 */
export const CLAVE_LOCAL = "demo-lavadero:local";

/** Lo guardado, si es un local; si no, `null`: hay que volver a preguntar. */
export function localGuardado(texto: string | null): LocalId | null {
  return LOCALES.find((l) => String(l) === texto) ?? null;
}

let actual: LocalId | null | undefined;
const oyentes = new Set<() => void>();

function leer(): LocalId | null {
  if (actual !== undefined) return actual;
  try {
    actual = localGuardado(localStorage.getItem(CLAVE_LOCAL));
  } catch {
    actual = null;
  }
  return actual;
}

function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  return () => void oyentes.delete(avisar);
}

/** Elegir un local, o `null` para volver a «¿En qué local estás?». */
export function elegirLocal(local: LocalId | null) {
  actual = local;
  try {
    if (local === null) localStorage.removeItem(CLAVE_LOCAL);
    else localStorage.setItem(CLAVE_LOCAL, String(local));
  } catch {
    // Sin permiso: se acuerda mientras la página esté abierta.
  }
  oyentes.forEach((avisar) => avisar());
}

/** `undefined` en el servidor y al hidratar: todavía no se leyó lo guardado. */
export const useLocalElegido = () => useSyncExternalStore<LocalId | null | undefined>(suscribir, leer, () => undefined);
