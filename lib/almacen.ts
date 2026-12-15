"use client";

import { useSyncExternalStore } from "react";
import { hoyEnCordoba } from "./formato";
import { crearSemilla } from "./semilla";
import type { Estado } from "./tipos";

/**
 * El estado vive en la pestaña. Se guarda en sessionStorage porque en el celular
 * abrir la cámara puede descargar la página, y la demo no se puede perder ahí.
 * Si cambia la forma de `Estado`, subí la versión de la clave.
 */
const CLAVE = "demo-lavadero:v16";
let actual: Estado | null = null;
const oyentes = new Set<() => void>();

const nuevo = () => crearSemilla(hoyEnCordoba(new Date()));

function leer(): Estado {
  if (actual) return actual;
  try {
    const guardado = sessionStorage.getItem(CLAVE);
    actual = guardado ? (JSON.parse(guardado) as Estado) : nuevo();
  } catch {
    actual = nuevo();
  }
  return actual;
}

function guardar(e: Estado) {
  actual = e;
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify(e));
  } catch {
    // Sin lugar o sin permiso: la demo sigue en memoria.
  }
  oyentes.forEach((avisar) => avisar());
}

function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  return () => void oyentes.delete(avisar);
}

export const cambiar = (accion: (e: Estado) => Estado) => guardar(accion(leer()));
export const reiniciar = () => guardar(nuevo());

/** `null` en el servidor: los datos dependen de la fecha de hoy. */
export const useEstado = () => useSyncExternalStore<Estado | null>(suscribir, leer, () => null);
