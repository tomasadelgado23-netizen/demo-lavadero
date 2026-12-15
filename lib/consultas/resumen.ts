import { DIA, inicioDelDia } from "../formato";
import { ABRE, LOCALES } from "../negocio";
import type { Estado, LocalId } from "../tipos";

type Suma = { autos: number; total: number };
export type ResumenLocal = Suma & { local: LocalId; autosAntes: number; totalAntes: number };
export type Resumen = Omit<ResumenLocal, "local"> & { locales: ResumenLocal[] };

/**
 * Hoy contra el mismo día de la semana anterior HASTA LA MISMA HORA. Comparar
 * una tarde a medias contra un día entero daría siempre que se viene perdiendo.
 */
export function resumenDelDia(e: Estado): Resumen {
  const sumar = (desde: number, hasta: number, local: LocalId): Suma => {
    const listos = e.lavados.filter(
      (l) => l.local === local && l.listo !== null && l.listo >= desde && l.listo <= hasta,
    );
    return { autos: listos.length, total: listos.reduce((t, l) => t + l.importe, 0) };
  };
  const hoy = inicioDelDia(e.ahora);
  const locales = LOCALES.map((local) => {
    const antes = sumar(hoy - 7 * DIA, e.ahora - 7 * DIA, local);
    return { local, ...sumar(hoy, e.ahora, local), autosAntes: antes.autos, totalAntes: antes.total };
  });
  const suma = (campo: "autos" | "total" | "autosAntes" | "totalAntes") =>
    locales.reduce((t, l) => t + l[campo], 0);
  return {
    locales,
    autos: suma("autos"),
    total: suma("total"),
    autosAntes: suma("autosAntes"),
    totalAntes: suma("totalAntes"),
  };
}

const HORA = 3_600_000;

/** Autos terminados hoy en un local, hora por hora, desde que abre hasta la hora del reloj. */
export function autosPorHora(e: Estado, local: LocalId): { hora: number; autos: number }[] {
  const hoy = inicioDelDia(e.ahora);
  const ahora = Math.floor((e.ahora - hoy) / HORA);
  const listos = e.lavados.filter((l) => l.local === local && l.listo !== null && l.listo >= hoy && l.listo <= e.ahora);
  const horas: { hora: number; autos: number }[] = [];
  for (let h = ABRE / 60; h <= ahora; h++) {
    horas.push({ hora: h, autos: listos.filter((l) => Math.floor(((l.listo ?? 0) - hoy) / HORA) === h).length });
  }
  return horas;
}
