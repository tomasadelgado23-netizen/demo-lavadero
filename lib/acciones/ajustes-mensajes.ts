import { cambiarLocal } from "../cambios";
import { cuantasLetras, recortar } from "../formato";
import { LOCALES, nombreLocal } from "../negocio";
import type { Estado, LocalId } from "../tipos";

export type ResultadoMensajes = { ok: true; estado: Estado } | { ok: false; errores: { aviso?: string; dias?: string; negocio?: string; local?: string } };

/** Lo más largo que se acepta: entra arriba en el celular y en una línea del mensaje. */
export const MAX_NEGOCIO = 40;

/** El nombre del negocio: uno solo para los dos locales. Va arriba en la app y en los mensajes, con {negocio}. */
export function editarNegocio(e: Estado, texto: string): ResultadoMensajes {
  const negocio = texto.trim().replace(/\s+/g, " ");
  if (negocio === "") return { ok: false, errores: { negocio: "Escribí el nombre del negocio, por ejemplo: Lavadero Sierras." } };
  if (cuantasLetras(negocio) > MAX_NEGOCIO) return { ok: false, errores: { negocio: `Usá un nombre más corto: hasta ${MAX_NEGOCIO} letras.` } };
  return { ok: true, estado: { ...e, negocio } };
}

/** Lo más largo para el nombre de un local: entra arriba en el celular, como el del negocio. */
export const MAX_NOMBRE_LOCAL = 40;

const comparable = (nombre: string) => nombre.trim().replace(/\s+/g, " ").toLocaleLowerCase("es");

/** El nombre de un local («Sucursal Alvear»), en lugar de «Local N». No puede ser el mismo que el del otro local. */
export function nombrarLocal(e: Estado, local: LocalId, texto: string): ResultadoMensajes {
  const nombre = texto.trim().replace(/\s+/g, " ");
  if (nombre === "") return { ok: false, errores: { local: "Escribí el nombre del local, por ejemplo: Sucursal Alvear." } };
  if (cuantasLetras(nombre) > MAX_NOMBRE_LOCAL) return { ok: false, errores: { local: `Usá un nombre más corto: hasta ${MAX_NOMBRE_LOCAL} letras.` } };
  const repetido = LOCALES.some((otro) => otro !== local && comparable(nombreLocal(e, otro)) === comparable(nombre));
  if (repetido) return { ok: false, errores: { local: "Ese nombre ya lo tiene el otro local." } };
  return { ok: true, estado: cambiarLocal(e, local, { nombre }) };
}

/** El dueño cambia el aviso de auto listo. Sin {patente}, el cliente no sabría qué auto: no se guarda. */
export function editarAvisoListo(e: Estado, local: LocalId, texto: string): ResultadoMensajes {
  const aviso = recortar(texto.trim(), 600);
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
