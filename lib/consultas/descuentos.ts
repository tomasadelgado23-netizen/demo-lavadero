import { inicioDelDia } from "../formato";
import { precioCon } from "../negocio";
import { normalizarPatente } from "../patente";
import { normalizarTelefono } from "../telefono";
import type { Cliente, Estado, Lavado, LocalId } from "../tipos";

export type Descuento = { porcentaje: number; motivo: string };

/** Cuántos lavados lleva el cliente en ese local, contando los que están adentro. */
export const lavadosDe = (e: Estado, local: LocalId, clienteId: string | null) =>
  clienteId === null ? 0 : e.lavados.filter((l) => l.clienteId === clienteId && l.local === local).length;

/**
 * El descuento del auto que se está por cargar en ese local. Las promos son del
 * local y no se suman: va la mejor. El descuento personal (la promo para los que
 * no vienen) vale en los dos y va al final, así ante un empate el cliente lo
 * conserva para otra vez.
 */
export function descuentoPara(e: Estado, local: LocalId, clienteId: string | null, patente: string): Descuento | null {
  const hoy = inicioDelDia(e.ahora);
  const candidatos = e.locales[local].promos.flatMap((p): Descuento[] => {
    if (p.tipo === "unDia") return p.dia === hoy ? [{ porcentaje: p.descuento, motivo: "promo del día" }] : [];
    if (p.tipo === "segundoAuto") {
      const otroHoy = e.lavados.some(
        (l) => l.clienteId === clienteId && l.local === local && l.patente !== patente && inicioDelDia(l.entro) === hoy,
      );
      return otroHoy ? [{ porcentaje: p.descuento, motivo: "segundo auto del día" }] : [];
    }
    const numero = lavadosDe(e, local, clienteId) + 1;
    return numero % p.cada === 0 ? [{ porcentaje: p.descuento, motivo: `lavado número ${numero}` }] : [];
  });
  const personal = clienteId === null ? null : (e.clientes.find((c) => c.id === clienteId)?.descuento ?? null);
  if (personal) candidatos.push({ porcentaje: personal, motivo: "promo para que vuelva" });
  return candidatos.reduce<Descuento | null>((mejor, d) => (mejor && mejor.porcentaje >= d.porcentaje ? mejor : d), null);
}

/** El auto dice de quién es; si es un auto nuevo, el teléfono dice si la persona ya vino. */
export const clienteDeLaCarga = (e: Estado, patenteEscrita: string, telefonoEscrito: string): Cliente | undefined => {
  const patente = normalizarPatente(patenteEscrita);
  const telefono = normalizarTelefono(telefonoEscrito);
  return e.clientes.find((c) => c.autos.includes(patente)) ?? (telefono ? e.clientes.find((c) => c.telefono === telefono) : undefined);
};

/** El nombre guardado del cliente de la carga, para precargarlo; vacío si es nuevo o no lo tenemos. */
export const nombreDeLaCarga = (e: Estado, patente: string, telefono: string): string =>
  clienteDeLaCarga(e, patente, telefono)?.nombre ?? "";

/** El descuento que se va a aplicar con lo escrito en la carga: el mismo que usa `cargarAuto`. */
export const descuentoDeLaCarga = (e: Estado, local: LocalId, patente: string, telefono: string) =>
  descuentoPara(e, local, clienteDeLaCarga(e, patente, telefono)?.id ?? null, normalizarPatente(patente));

/** QA 23/12, S6: lo que se aclara en el cobro de un auto que la promo del día no alcanzó. */
export const NOTA_PROMO_NUEVOS = "La promo de hoy aplica a los autos cargados desde que se activó.";

/**
 * Hay una promo «Un día» de hoy en el local del lavado, el auto se cargó antes
 * de que se activara y no tuvo ese descuento: no le tocó. Re-crear la promo el
 * mismo día mueve `desde`, así que lo que decide es el importe guardado: si ya
 * pagaba el precio con ese descuento (o menos), la tuvo. Una promo guardada sin
 * `desde` vale desde el inicio de su día.
 */
export function promoNoAplicada(e: Estado, l: Lavado): boolean {
  const hoy = inicioDelDia(e.ahora);
  const { promos, catalogo } = e.locales[l.local];
  return promos.some(
    (p) =>
      p.tipo === "unDia" &&
      p.dia === hoy &&
      // Sin `desde`, el inicio del día; y una creada antes de su día (para mañana) vale recién desde ese día.
      l.entro < Math.max(p.desde ?? p.dia, p.dia) &&
      l.importe > precioCon(catalogo, l.servicio, l.extras, p.descuento),
  );
}
