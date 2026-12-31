import { cambiarLocal, completarCon, delLocal } from "../cambios";
import { hacerLugar } from "../lugares";
import type { Estado, LocalId } from "../tipos";

/** Lo que llega de Ajustes → Horario y lugares: las horas y los lugares como se escribieron. */
export type DatosHorario = { abre: string; cierra: string; cerrados: number[]; lugares: string };
/** Lo que cambió (S21). `cerrados` ya no se edita (no cambiaba nada): lo traen los comandos de antes, que se reaplican igual. */
export type CambioHorario = Partial<DatosHorario>;
export type ErroresHorario = Partial<Record<"horario" | "lugares" | "cerrados", string>>;
export type ResultadoHorario = { ok: true; estado: Estado } | { ok: false; errores: ErroresHorario };

const entero = (texto: string) => (/^\d+$/.test(texto.trim()) ? Number(texto.trim()) : NaN);

/**
 * El dueño cambia el horario y cuántos autos se lavan a la
 * vez en un local (S13). Con más lugares entran los que esperan (si entran solos); con menos, no
 * se saca a nadie de Lavando: los que llegan esperan hasta que haya lugar.
 */
export function editarHorario(e: Estado, local: LocalId, cambio: CambioHorario): ResultadoHorario {
  const { horario, lugares: lugaresDeAhora } = delLocal(e, local);
  const ahora: DatosHorario = { abre: String(horario.abre), cierra: String(horario.cierra), cerrados: horario.cerrados, lugares: String(lugaresDeAhora) };
  const datos = completarCon(ahora, cambio);
  if (!datos) return { ok: true, estado: e };
  const abre = entero(datos.abre);
  const cierra = entero(datos.cierra);
  const lugares = entero(datos.lugares);
  const cerrados = [...new Set(datos.cerrados)].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort();
  const errores: ErroresHorario = {};
  if (!(abre >= 0 && cierra <= 24 && cierra > abre)) errores.horario = "Cierra después de abrir: poné horas de 0 a 24, por ejemplo de 9 a 19.";
  if (!(lugares >= 1 && lugares <= 20)) errores.lugares = "Poné cuántos autos se lavan a la vez, de 1 a 20.";
  if (cerrados.length >= 7) errores.cerrados = "Tiene que abrir al menos un día.";
  if (Object.keys(errores).length > 0) return { ok: false, errores };
  return { ok: true, estado: hacerLugar(cambiarLocal(e, local, { horario: { abre, cierra, cerrados }, lugares }), local) };
}
