import { delLocal } from "./cambios";
import type { Estado, Lavado, LocalId } from "./tipos";

/**
 * Los lugares de cada local (S13): cuántos autos se lavan a la vez. No hay
 * turnos ni reservas. Ocupa lugar el que se está lavando, hasta que pasa a
 * secado o se toca «Listo» (S16). El auto que llega queda en la cola y pasa
 * cuando el encargado toca «Lavar» (cola-y-carga, S1). Los cargados sin la marca
 * `colaManual` (la versión anterior) siguen la regla de antes: entran solos
 * cuando hay lugar, primero el que se retira antes.
 */
export type EstadoLavado = "esperando" | "lavando" | "secado" | "listo" | "cobrado";

/** En secado ya dejó su lugar de lavado (reunión 16/12, S1). */
export function estadoDe(l: Lavado): EstadoLavado {
  if (l.listo !== null) return l.cobro ? "cobrado" : "listo";
  if (l.esperando) return "esperando";
  return l.secado === undefined ? "lavando" : "secado";
}

/** Cuándo empezó a lavarse: al llegar, salvo que haya esperado. */
export const empezoA = (l: Lavado) => l.empezo ?? l.entro;

/** Los de lavado del local: el detailing tiene su sección y su cupo. */
export const deLocal = (e: Estado, local: LocalId) => e.lavados.filter((l) => l.local === local && !l.detailing);

export const lugaresOcupados = (e: Estado, local: LocalId) => deLocal(e, local).filter((l) => estadoDe(l) === "lavando").length;
export const lugaresLibres = (e: Estado, local: LocalId) => Math.max(0, delLocal(e, local).lugares - lugaresOcupados(e, local));

/** Lavando: los que ocupan lugar, el que empezó antes primero. */
export const lavandoEn = (e: Estado, local: LocalId) =>
  deLocal(e, local)
    .filter((l) => estadoDe(l) === "lavando")
    .sort((a, b) => empezoA(a) - empezoA(b) || a.entro - b.entro);

/** Sin hora de salida va después de cualquiera con hora. */
const porHoraDeSalida = (a: Lavado, b: Lavado) => (a.salida ?? Infinity) - (b.salida ?? Infinity) || 0;

/**
 * Esperando, en el orden de la fila: el que se retira antes primero y, sin
 * hora de salida, el que llegó primero (S5).
 */
export const esperandoEn = (e: Estado, local: LocalId) =>
  deLocal(e, local).filter((l) => estadoDe(l) === "esperando").sort((a, b) => porHoraDeSalida(a, b) || a.entro - b.entro);

/** Entra solo cuando hay lugar: los de la cola manual, no. */
export const entraSolo = (l: Lavado) => !l.colaManual;

/** Mientras haya lugar, entra el primero de la fila de ese local que entra solo, a la hora de ahora. */
export function hacerLugar(e: Estado, local: LocalId): Estado {
  const entran = new Set(esperandoEn(e, local).filter(entraSolo).slice(0, lugaresLibres(e, local)).map((l) => l.id));
  if (entran.size === 0) return e;
  return {
    ...e,
    lavados: e.lavados.map((l) => {
      if (!entran.has(l.id)) return l;
      const entra: Lavado = { ...l, empezo: e.ahora };
      delete entra.esperando;
      return entra;
    }),
  };
}

/** «Lavar»: de la cola a Lavando, el que elija el encargado. Que haya lugar lo mira `admitir` (`sinLugarParaLavar`). */
export function pasarALavado(e: Estado, lavadoId: string): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado || lavado.detailing || estadoDe(lavado) !== "esperando") return e;
  const entra: Lavado = { ...lavado, empezo: e.ahora };
  delete entra.esperando;
  delete entra.colaManual;
  return { ...e, lavados: e.lavados.map((l) => (l.id === lavadoId ? entra : l)) };
}

export const SIN_LUGAR_LAVANDO = "Lavando lleno";

/** Por qué un «Lavar» nuevo no entra ahora (`null`: entra). */
export function sinLugarParaLavar(e: Estado, lavadoId: string): string | null {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  return lavado && !lavado.detailing && estadoDe(lavado) === "esperando" && lugaresLibres(e, lavado.local) === 0 ? SIN_LUGAR_LAVANDO : null;
}

/** «2 de 3 lugares ocupados» */
export const textoLugares = (ocupados: number, lugares: number) =>
  `${ocupados} de ${lugares} ${lugares === 1 ? "lugar ocupado" : "lugares ocupados"}`;

/** Lo que dice el botón «Lavar» cuando no hay lugar. */
export const SIN_LUGAR_LAVADO = "Sin lugar";

/** Con Lavando lleno: lo que se le dice al encargado. `null` si hay lugar. */
export function avisoSinLugar(e: Estado, local: LocalId): string | null {
  if (lugaresLibres(e, local) > 0) return null;
  return `${SIN_LUGAR_LAVADO} (${textoLugares(lugaresOcupados(e, local), delLocal(e, local).lugares)}): sigue en la cola.`;
}
