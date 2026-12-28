import { cambiarLocal, completarCon, delLocal } from "../cambios";
import { hacerLugar } from "../lugares";
import type { Estado, LocalId } from "../tipos";

/** Lo que llega de Ajustes → Horario y lugares: las horas y los lugares como se escribieron. */
export type DatosHorario = { abre: string; cierra: string; cerrados: number[]; lugares: string };
/** Lo que cambió (S21). `dias`: solo los días tocados, `true` si abre; `cerrados`, la lista entera, es de los comandos de antes. */
export type CambioHorario = Partial<DatosHorario> & { dias?: Partial<Record<number, boolean>> };
export type ErroresHorario = Partial<Record<"horario" | "lugares" | "cerrados", string>>;
export type ResultadoHorario = { ok: true; estado: Estado } | { ok: false; errores: ErroresHorario };

const entero = (texto: string) => (/^\d+$/.test(texto.trim()) ? Number(texto.trim()) : NaN);

/**
 * El dueño cambia el horario, los días cerrados y cuántos autos se lavan a la
 * vez en un local (S13). Con más lugares entran los que esperan; con menos, no
 * se saca a nadie de Lavando: los que llegan esperan hasta que haya lugar.
 */
export function editarHorario(e: Estado, local: LocalId, { dias = {}, ...cambio }: CambioHorario): ResultadoHorario {
  const { horario, lugares: lugaresDeAhora } = delLocal(e, local);
  const ahora: DatosHorario = { abre: String(horario.abre), cierra: String(horario.cierra), cerrados: horario.cerrados, lugares: String(lugaresDeAhora) };
  const tocados = Object.entries(dias).filter(([, abre]) => abre !== undefined);
  const datos = completarCon(ahora, cambio) ?? (tocados.length > 0 ? ahora : null);
  if (!datos) return { ok: true, estado: e };
  const abre = entero(datos.abre);
  const cierra = entero(datos.cierra);
  const lugares = entero(datos.lugares);
  const sinTocar = datos.cerrados.filter((d) => dias[d] === undefined);
  const cerrados = [...new Set([...sinTocar, ...tocados.filter(([, abre]) => !abre).map(([dia]) => Number(dia))])].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort();
  const errores: ErroresHorario = {};
  if (!(abre >= 0 && cierra <= 24 && cierra > abre)) errores.horario = "Cierra después de abrir: poné horas de 0 a 24, por ejemplo de 9 a 19.";
  if (!(lugares >= 1 && lugares <= 20)) errores.lugares = "Poné cuántos autos se lavan a la vez, de 1 a 20.";
  if (cerrados.length >= 7) errores.cerrados = "Tiene que abrir al menos un día.";
  if (Object.keys(errores).length > 0) return { ok: false, errores };
  return { ok: true, estado: hacerLugar(cambiarLocal(e, local, { horario: { abre, cierra, cerrados }, lugares }), local) };
}
