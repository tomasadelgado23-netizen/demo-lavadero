import { cambiarLocal } from "../cambios";
import type { Estado, LocalId } from "../tipos";

export type ResultadoMensajes = { ok: true; estado: Estado } | { ok: false; errores: { aviso?: string; dias?: string } };

/** El dueño cambia el aviso de auto listo. Sin {patente}, el cliente no sabría qué auto: no se guarda. */
export function editarAvisoListo(e: Estado, local: LocalId, texto: string): ResultadoMensajes {
  const aviso = texto.trim().slice(0, 600);
  if (aviso === "") return { ok: false, errores: { aviso: "Escribí el aviso, por ejemplo: {saludo} Tu auto {patente} ya está listo." } };
  if (!aviso.includes("{patente}")) return { ok: false, errores: { aviso: "El aviso tiene que decir qué auto es: dejá {patente} en el texto." } };
  return { ok: true, estado: cambiarLocal(e, local, { avisoListo: aviso }) };
}

/** A los cuántos días de un premium se avisa que venció la cera. Días enteros, de una semana a un año. */
export function editarDiasCera(e: Estado, local: LocalId, texto: string): ResultadoMensajes {
  const limpio = texto.trim();
  const dias = Number(limpio);
  if (!/^\d+$/.test(limpio) || dias < 7 || dias > 365) return { ok: false, errores: { dias: "Poné los días, entre 7 y 365." } };
  return { ok: true, estado: cambiarLocal(e, local, { diasCera: dias }) };
}
