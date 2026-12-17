import { cuposDe, textoCupo } from "./etapas";
import { diaCorto, diasEntre, hora } from "./formato";
import { empezoA, estadoDe } from "./lugares";
import type { Estado, Lavado, LocalId } from "./tipos";

/**
 * Detailing (reunión 16/12, S3): su pestaña, su cupo (1 por defecto) y puede
 * quedarse días. Se carga con el mismo formulario eligiendo el servicio
 * «Detailing» (o marcándolo) y se cobra como cualquier lavado. Con el cupo
 * lleno espera en su sección y entra cuando se libera un lugar, primero el que
 * se retira antes y, sin hora, el que llegó primero. El cierre del día no lo termina.
 */
export const SERVICIO_DETAILING = "detailing";

const delDetailing = (e: Estado, local: LocalId) => e.lavados.filter((l) => l.local === local && l.detailing);

/** Los que están en detailing, el que empezó antes primero. */
export const detailingEn = (e: Estado, local: LocalId) =>
  delDetailing(e, local)
    .filter((l) => estadoDe(l) === "lavando")
    .sort((a, b) => empezoA(a) - empezoA(b) || a.entro - b.entro);

/** Los que esperan lugar en detailing, en el orden en que entran. */
export const esperandoDetailing = (e: Estado, local: LocalId) =>
  delDetailing(e, local)
    .filter((l) => estadoDe(l) === "esperando")
    .sort((a, b) => (a.salida ?? Infinity) - (b.salida ?? Infinity) || a.entro - b.entro);

export const detailingLibre = (e: Estado, local: LocalId) => Math.max(0, cuposDe(e, local).detailing - detailingEn(e, local).length);

/** Mientras haya cupo, entra el primero que espera, a la hora de ahora. */
export function hacerLugarDetailing(e: Estado, local: LocalId): Estado {
  const entran = new Set(esperandoDetailing(e, local).slice(0, detailingLibre(e, local)).map((l) => l.id));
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

/** Antes de cargar un detailing: si el cupo está lleno, el que se cargue va a esperar. */
export function avisoDetailingLleno(e: Estado, local: LocalId): string | null {
  if (detailingLibre(e, local) > 0) return null;
  return `Detailing lleno (${textoCupo(detailingEn(e, local).length, cuposDe(e, local).detailing)}): el que cargues queda esperando.`;
}

/** El día que entró es el día 1. */
export const diaDeDetailing = (l: Lavado, ahora: number) => diasEntre(l.entro, ahora) + 1;
export const textoDias = (dia: number) => `Día ${dia}`;
/** «entró domingo 6/12, 10:15» */
export const textoIngreso = (l: Lavado) => `entró ${diaCorto(l.entro)}, ${hora(l.entro)}`;
