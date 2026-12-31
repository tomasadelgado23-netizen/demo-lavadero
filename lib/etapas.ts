import { cambiarLocal, completarCon, delLocal } from "./cambios";
import { hacerLugarDetailing } from "./detailing";
import { deLocal, estadoDe, hacerLugar } from "./lugares";
import type { Estado, LocalId } from "./tipos";

/**
 * Las etapas con cupo de cada local (reunión 16/12, S1 y S4): Lavando usa los
 * `lugares` del local; Secado y Detailing, sus `cupos` (sin dato: 4 y 1).
 * Esperando → Lavando → Secado → Listo. Pasar a secado libera el lugar de
 * lavado y entra el que espera, si entra solo; con el secado lleno, el auto sigue en Lavando.
 */
export const CUPOS_INICIALES = { secado: 4, detailing: 1 } as const;

export const cuposDe = (e: Estado, local: LocalId) => {
  const { lugares, cupos = CUPOS_INICIALES } = delLocal(e, local);
  return { lavando: lugares, secado: cupos.secado, detailing: cupos.detailing };
};

/** En secado, el que pasó primero arriba. */
export const secadoEn = (e: Estado, local: LocalId) =>
  deLocal(e, local)
    .filter((l) => estadoDe(l) === "secado")
    .sort((a, b) => (a.secado ?? 0) - (b.secado ?? 0) || a.entro - b.entro);

export const secadoLibre = (e: Estado, local: LocalId) => Math.max(0, cuposDe(e, local).secado - secadoEn(e, local).length);

/** «2 de 4»: cuántos hay en la etapa y su cupo. */
export const textoCupo = (ocupados: number, cupo: number) => `${ocupados} de ${cupo}`;

/** Lo que dice el botón «A secado» cuando no hay lugar. */
export const SIN_LUGAR_SECADO = "Secado lleno";

/** Con el secado lleno: lo que se le dice al encargado. `null` si hay lugar. */
export function avisoSecadoLleno(e: Estado, local: LocalId): string | null {
  if (secadoLibre(e, local) > 0) return null;
  return `${SIN_LUGAR_SECADO} (${textoCupo(secadoEn(e, local).length, cuposDe(e, local).secado)}): sigue en Lavando.`;
}

/** De Lavando a Secado: libera su lugar y entra el que espera. Sin lugar en secado, no cambia nada. */
export function pasarASecado(e: Estado, lavadoId: string): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado || lavado.detailing || estadoDe(lavado) !== "lavando" || secadoLibre(e, lavado.local) === 0) return e;
  return hacerLugar({ ...e, lavados: e.lavados.map((l) => (l.id === lavadoId ? { ...l, secado: e.ahora } : l)) }, lavado.local);
}

/** Lo que llega de Ajustes → Cupos, como se escribió. Lavando se cambia con los lugares (`editarHorario`). */
export type DatosCupos = { secado: string; detailing: string };
export type ErroresCupos = Partial<Record<keyof DatosCupos, string>>;
export type ResultadoCupos = { ok: true; estado: Estado } | { ok: false; errores: ErroresCupos };

const entero = (texto: string) => (/^\d+$/.test(texto.trim()) ? Number(texto.trim()) : NaN);

/**
 * El dueño cambia los cupos de secado y detailing de un local; trae solo lo que
 * cambió (S21). Bajarlos no saca a nadie. `entran`: con más cupo pasa el que espera en detailing (S19);
 * los comandos de antes no lo traen y se reaplican igual: si no, cobros ya aceptados quedarían afuera.
 */
export function editarCupos(e: Estado, local: LocalId, cambio: Partial<DatosCupos>, entran = false): ResultadoCupos {
  const ahora = cuposDe(e, local);
  const datos = completarCon({ secado: String(ahora.secado), detailing: String(ahora.detailing) }, cambio);
  if (!datos) return { ok: true, estado: e };
  const secado = entero(datos.secado);
  const detailing = entero(datos.detailing);
  const errores: ErroresCupos = {};
  if (!(secado >= 1 && secado <= 20)) errores.secado = "Poné cuántos autos entran en secado, de 1 a 20.";
  if (!(detailing >= 1 && detailing <= 20)) errores.detailing = "Poné cuántos autos entran en detailing, de 1 a 20.";
  if (Object.keys(errores).length > 0) return { ok: false, errores };
  const conCupos = cambiarLocal(e, local, { cupos: { secado, detailing } });
  return { ok: true, estado: entran ? hacerLugarDetailing(conCupos, local) : conCupos };
}
