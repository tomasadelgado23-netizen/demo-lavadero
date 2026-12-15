import { cargarAuto, crearServicio, type DatosAuto } from "../acciones";
import { delLocal } from "../cambios";
import { serviciosOfrecidos } from "../negocio";
import { crearSemilla } from "../semilla";
import type { Estado, Lavado, LocalId } from "../tipos";

export const HOY = Date.UTC(2026, 11, 8);
export const nuevo = () => crearSemilla(HOY);

/** Sin clientes ni actividad, para que «Pasar días» no traiga ceras de la semilla. */
export function vacio(): Estado {
  const s = nuevo();
  const limpio = (local: LocalId) => ({ ...s.locales[local], avisos: [], chats: {}, contactos: [], pendientes: {} });
  return { ...s, clientes: [], lavados: [], locales: { 1: limpio(1), 2: limpio(2) } };
}

export type Resultado = { ok: true; estado: Estado } | { ok: false; errores: Record<string, string | undefined> };
export function bien(r: Resultado): Estado {
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
}

export const AUTO = { patente: "AB123CD", telefono: "3515551234", nombre: "Rita Benítez" };
export function cargar(e: Estado, datos: Omit<DatosAuto, "patente" | "telefono">) {
  const r = cargarAuto(e, { ...AUTO, ...datos });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, lavado: r.estado.lavados.at(-1) as Lavado };
}

export const ofrecidos = (e: Estado, local: LocalId) => serviciosOfrecidos(delLocal(e, local).catalogo).map((s) => s.nombre);
export const motos = (e: Estado) => bien(crearServicio(e, 2, { nombre: "Lavado de motos", descripcion: "Moto completa.", precio: "18.000" }));
export const idDe = (e: Estado, local: LocalId, nombre: string) =>
  delLocal(e, local).catalogo.servicios.find((s) => s.nombre === nombre)?.id ?? "";
