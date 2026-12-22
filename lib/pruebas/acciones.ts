import { cargarAuto } from "../acciones";
import { adelantarDias } from "./adelantar";
import { mandarPromoRecontacto } from "../seguimiento";
import { delLocal } from "../cambios";
import { crearSemilla } from "../semilla";
import type { Estado, Lavado } from "../tipos";
import { secarYListo } from "./listo";

export const HOY = Date.UTC(2026, 11, 8);
export const nuevo = () => crearSemilla(HOY);
export const DATOS = { patente: "ab 123 cd", telefono: "0351 15 555 1234", servicio: "tradicional", local: 2, nombre: "Rita Benítez" } as const;

export function cargar(e: Estado, datos: Parameters<typeof cargarAuto>[1] = DATOS) {
  const r = cargarAuto(e, datos);
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  const lavado = r.estado.lavados.at(-1) as Lavado;
  return { e: r.estado, lavado };
}
/** Cargó, se fue y no volvió: a los 30 días el equipo lo recontacta con la promo. */
export function recontactado() {
  const { e, lavado } = cargar(nuevo());
  const futuro = adelantarDias(adelantarDias(secarYListo(e, lavado.id), 15), 15);
  const aviso = delLocal(futuro, 2).avisos.find((a) => a.clienteId === lavado.clienteId && a.tipo === "recontactar");
  if (!aviso) throw new Error("no hubo aviso para recontactar");
  return mandarPromoRecontacto(futuro, 2, aviso.id);
}
