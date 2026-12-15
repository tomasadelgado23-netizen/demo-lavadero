import { delLocal } from "./cambios";
import type { Estado, Lavado, LocalId } from "./tipos";

/**
 * Los lugares de cada local (S13): cuántos autos se lavan a la vez. No hay
 * turnos ni reservas. Ocupa lugar solo el que se está lavando; el que «ya se
 * termina» sigue en Lavando pero lo dejó libre. Con todos ocupados, el auto que
 * llega queda esperando y entra solo, por orden de llegada, cuando se libera uno.
 */
export type EstadoLavado = "esperando" | "lavando" | "terminando" | "listo" | "cobrado";

export function estadoDe(l: Lavado): EstadoLavado {
  if (l.listo !== null) return l.cobro ? "cobrado" : "listo";
  if (l.esperando) return "esperando";
  return l.termina === undefined ? "lavando" : "terminando";
}

/** Cuándo empezó a lavarse: al llegar, salvo que haya esperado. */
export const empezoA = (l: Lavado) => l.empezo ?? l.entro;

const deLocal = (e: Estado, local: LocalId) => e.lavados.filter((l) => l.local === local);

export const lugaresOcupados = (e: Estado, local: LocalId) => deLocal(e, local).filter((l) => estadoDe(l) === "lavando").length;
export const lugaresLibres = (e: Estado, local: LocalId) => Math.max(0, delLocal(e, local).lugares - lugaresOcupados(e, local));

/** Lavando: los que ocupan lugar y los que ya se terminan, el que empezó antes primero. */
export const lavandoEn = (e: Estado, local: LocalId) =>
  deLocal(e, local)
    .filter((l) => ["lavando", "terminando"].includes(estadoDe(l)))
    .sort((a, b) => empezoA(a) - empezoA(b) || a.entro - b.entro);

/** Esperando, el que llegó primero primero: es el próximo en entrar. */
export const esperandoEn = (e: Estado, local: LocalId) =>
  deLocal(e, local).filter((l) => estadoDe(l) === "esperando").sort((a, b) => a.entro - b.entro);

/** Mientras haya lugar, entra el que espera hace más en ese local, a la hora de ahora. */
export function hacerLugar(e: Estado, local: LocalId): Estado {
  const entran = new Set(esperandoEn(e, local).slice(0, lugaresLibres(e, local)).map((l) => l.id));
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

/** Lo que se le dice al encargado al cargar un auto sin lugar. */
export const NO_HAY_LUGAR = "No hay lugar: queda esperando. Entra cuando se libere uno.";

/** «2 de 3 lugares ocupados» */
export const textoLugares = (ocupados: number, lugares: number) =>
  `${ocupados} de ${lugares} ${lugares === 1 ? "lugar ocupado" : "lugares ocupados"}`;

/** Antes de cargar: si el local ya está lleno, el que se cargue va a esperar. */
export function avisoSinLugar(e: Estado, local: LocalId): string | null {
  if (lugaresLibres(e, local) > 0) return null;
  return `${textoLugares(lugaresOcupados(e, local), delLocal(e, local).lugares)}: el que cargues queda esperando.`;
}
