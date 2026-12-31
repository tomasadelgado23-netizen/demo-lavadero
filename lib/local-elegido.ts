"use client";

import { useSyncExternalStore } from "react";
import { LOCALES } from "./negocio";
import type { LocalId } from "./tipos";

/**
 * El local en el que trabaja el encargado (S32). Es de la computadora, no de la sesión:
 * va en localStorage con su propia clave, así se elige una sola vez, y una pestaña
 * nueva no lo olvida. También en el sessionStorage de cada pestaña: con una en cada
 * local, al recargarse (sola, para actualizarse) sigue en el suyo. La clave quedó con el nombre de antes: cambiarla haría elegir de nuevo.
 */
export const CLAVE_LOCAL = "demo-lavadero:local";

/** Lo guardado, si es un local; si no, `null`: hay que volver a preguntar. */
export function localGuardado(texto: string | null): LocalId | null {
  return LOCALES.find((l) => String(l) === texto) ?? null;
}

let actual: LocalId | null | undefined;
const oyentes = new Set<() => void>();

/** Primero el de la pestaña. Con el permiso negado, nombrarlos ya tira: por eso van en funciones. */
const ALMACENES = [() => sessionStorage, () => localStorage];

function leerDe(almacen: () => Storage): LocalId | null {
  try {
    return localGuardado(almacen().getItem(CLAVE_LOCAL));
  } catch {
    return null;
  }
}

function guardarEn(almacen: () => Storage, local: LocalId | null) {
  try {
    if (local === null) almacen().removeItem(CLAVE_LOCAL);
    else almacen().setItem(CLAVE_LOCAL, String(local));
  } catch {
    // Sin permiso: se acuerda mientras la página esté abierta.
  }
}

/** El elegido en esta pestaña; si no eligió, el último de la computadora, que pasa a ser el suyo. */
export function leerLocal(): LocalId | null {
  if (actual !== undefined) return actual;
  const [pestana, equipo] = ALMACENES;
  actual = leerDe(pestana);
  if (actual === null) {
    actual = leerDe(equipo);
    if (actual !== null) guardarEn(pestana, actual);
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
  ALMACENES.forEach((almacen) => guardarEn(almacen, local));
  oyentes.forEach((avisar) => avisar());
}

/** `undefined` en el servidor y al hidratar: todavía no se leyó lo guardado. */
export const useLocalElegido = () => useSyncExternalStore<LocalId | null | undefined>(suscribir, leerLocal, () => undefined);
