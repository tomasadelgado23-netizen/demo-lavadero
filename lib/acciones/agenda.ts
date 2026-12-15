import { cambiarLocal } from "../cambios";
import type { Estado, LocalId } from "../tipos";

/** Lo que llega del formulario de Ajustes → Agenda: las horas y el cupo como se escribieron. */
export type DatosAgenda = { abre: string; cierra: string; cupo: string; cerrados: number[] };
export type ResultadoAgenda = { ok: true; estado: Estado } | { ok: false; errores: Partial<Record<"horario" | "cupo" | "cerrados", string>> };

const entero = (texto: string) => (/^\d+$/.test(texto.trim()) ? Number(texto.trim()) : NaN);

/**
 * El dueño cambia el horario, los días cerrados y los autos por turno de un
 * local (S2). Bajar el cupo no cancela reservas: ese turno queda con más autos
 * que lugares.
 */
export function editarAgenda(e: Estado, local: LocalId, datos: DatosAgenda): ResultadoAgenda {
  const abre = entero(datos.abre);
  const cierra = entero(datos.cierra);
  const cupo = entero(datos.cupo);
  const cerrados = [...new Set(datos.cerrados)].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort();
  const errores: Partial<Record<"horario" | "cupo" | "cerrados", string>> = {};
  if (!(abre >= 0 && cierra <= 24 && cierra > abre)) errores.horario = "Cierra después de abrir: poné horas de 0 a 24, por ejemplo de 9 a 19.";
  if (!(cupo >= 1 && cupo <= 20)) errores.cupo = "Poné cuántos autos se lavan por turno, de 1 a 20.";
  if (cerrados.length >= 7) errores.cerrados = "Tiene que abrir al menos un día.";
  if (Object.keys(errores).length > 0) return { ok: false, errores };
  return { ok: true, estado: cambiarLocal(e, local, { agenda: { abre, cierra, cupo, cerrados } }) };
}
