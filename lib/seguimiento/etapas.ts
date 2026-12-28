import { buscarCliente, cambiarLocal, delLocal } from "../cambios";
import { ultimosLavados } from "../consultas";
import { DIA, diasEntre, inicioDelDia } from "../formato";
import { LOCALES } from "../negocio";
import type { Cliente, Contacto, Estado, Lavado, LocalId } from "../tipos";

export type Etapa = "alDia" | "atrasado" | "recontactar" | "perdido";
/** `ultimo`: su última visita, en cualquiera de los dos locales (S36). `ritmo`: el de este local. */
export type Seguimiento = { cliente: Cliente; etapa: Etapa; dias: number; ritmo: number; ultimo: Lavado };

/** Cada cuántos días viene a ese local: el promedio entre visitas de días distintos. Con una sola, el plazo del dueño. */
export function ritmoDe(e: Estado, local: LocalId, clienteId: string): number {
  const dias = [
    ...new Set(
      e.lavados.filter((l) => l.clienteId === clienteId && l.local === local && l.listo !== null).map((l) => inicioDelDia(l.listo ?? 0)),
    ),
  ].sort((a, b) => a - b);
  if (dias.length < 2) return delLocal(e, local).seguimiento.diasPrimeraVez;
  return Math.max(1, Math.round((dias.at(-1)! - dias[0]) / DIA / (dias.length - 1)));
}

/**
 * Dónde está el cliente para ese local. `null` si no entra al seguimiento: no
 * vino a ese local, pidió la baja o está adentro (en cualquiera).
 * El ritmo es el de ese local; los días, desde la última visita a cualquiera.
 */
export function seguimientoDe(e: Estado, local: LocalId, clienteId: string): Seguimiento | null {
  const cliente = buscarCliente(e, clienteId);
  const ultimo = ultimosLavados(e, local).has(clienteId) ? ultimosLavados(e).get(clienteId) : undefined;
  if (!cliente || cliente.sinPromos || !ultimo?.listo) return null;
  if (e.lavados.some((l) => l.clienteId === clienteId && l.listo === null)) return null;
  const { seguimiento: s } = delLocal(e, local);
  const dias = diasEntre(ultimo.listo, e.ahora);
  const ritmo = ritmoDe(e, local, clienteId);
  const etapa: Etapa =
    dias > s.diasPerdido ? "perdido" : dias > ritmo + s.diasRecontactar ? "recontactar" : dias > ritmo ? "atrasado" : "alDia";
  return { cliente, etapa, dias, ritmo, ultimo };
}

export const seguimientos = (e: Estado, local: LocalId): Seguimiento[] =>
  e.clientes.flatMap((c) => seguimientoDe(e, local, c.id) ?? []).sort((a, b) => b.dias - a.dias);

export const perdidos = (e: Estado, local: LocalId) => seguimientos(e, local).filter((s) => s.etapa === "perdido");

/** Los que se pasaron de su ritmo y todavía se pueden recuperar. Los perdidos van en otra lista. */
export const pasadosDeRitmo = (e: Estado, local: LocalId) =>
  seguimientos(e, local).filter((s) => s.etapa === "atrasado" || s.etapa === "recontactar");

/** Lo que muestra el dueño: los avisos para recontactar que siguen abiertos en ese local. */
export const paraRecontactar = (e: Estado, local: LocalId) =>
  delLocal(e, local).avisos.filter((a) => a.tipo === "recontactar" && !a.resuelto).length;

/** Los dos locales juntos: el reporte de las 21 es uno solo. */
export const paraRecontactarEnTotal = (e: Estado) => LOCALES.reduce((t, local) => t + paraRecontactar(e, local), 0);

/**
 * Lo automático espera si le llegó cualquier mensaje de venta, de cualquiera de
 * los dos locales, hace menos de `diasEntreMensajes` (el del local que lo manda).
 */
export const puedeContactar = (e: Estado, local: LocalId, clienteId: string) =>
  !LOCALES.some((l) =>
    delLocal(e, l).contactos.some(
      (c) => c.clienteId === clienteId && e.ahora - c.hora < delLocal(e, local).seguimiento.diasEntreMensajes * DIA,
    ),
  );

/** Si la promo de recontacto le llegó hace menos de `diasEntreMensajes` (S17). Otro mensaje no cuenta. */
export const tienePromo = (e: Estado, local: LocalId, { promoEn }: Cliente) =>
  promoEn !== null && e.ahora - promoEn < delLocal(e, local).seguimiento.diasEntreMensajes * DIA;

export const anotarContacto = (e: Estado, local: LocalId, clienteId: string, tipo: Contacto["tipo"]): Estado =>
  cambiarLocal(e, local, (d) => ({ contactos: [...d.contactos, { clienteId, tipo, hora: e.ahora }] }));
