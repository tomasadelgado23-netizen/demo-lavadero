import { buscarCliente, cambiarCliente, cambiarLocal } from "../cambios";
import { recortar } from "../formato";
import { LOCALES } from "../negocio";
import { analizarPatente } from "../patente";
import { normalizarTelefono } from "../telefono";
import type { Estado } from "../tipos";
import { ERROR_TELEFONO } from "./datos-cliente";

/** El nombre lo escribe quien conoce al cliente, cuando quiera. Vacío, se borra. */
export const nombrarCliente = (e: Estado, clienteId: string, nombre: string): Estado =>
  cambiarCliente(e, clienteId, { nombre: recortar(nombre.trim().replace(/\s+/g, " "), 60) || null });

export type ResultadoTelefono = { ok: true; estado: Estado } | { ok: false; errores: { telefono: string } };

/**
 * Corrige el WhatsApp en la ficha (QA final, S8), con la misma regla que la
 * carga. El de otro cliente no entra: dice de quién es. Un cliente que no está o
 * el mismo número devuelven el mismo estado (no corresponde).
 */
export function corregirTelefono(e: Estado, clienteId: string, entrada: string): ResultadoTelefono {
  const telefono = normalizarTelefono(entrada);
  if (!telefono) return { ok: false, errores: { telefono: ERROR_TELEFONO } };
  const cliente = buscarCliente(e, clienteId);
  if (!cliente || cliente.telefono === telefono) return { ok: true, estado: e };
  const otro = e.clientes.find((c) => c.id !== clienteId && c.telefono === telefono);
  if (otro) return { ok: false, errores: { telefono: `Ese WhatsApp ya es de ${otro.nombre ?? otro.telefono}.` } };
  return { ok: true, estado: cambiarCliente(e, clienteId, { telefono }) };
}

/**
 * El auto pasa a otro cliente (se vendió, o lo trae otra persona; QA total, S24):
 * la patente queda solo en el nuevo. Los lavados de antes siguen siendo de quien
 * los trajo. Si ya es suyo o el cliente no está, el mismo estado (no corresponde).
 */
export function pasarAuto(e: Estado, patenteEscrita: string, clienteId: string): Estado {
  const { normalizada: patente, error } = analizarPatente(patenteEscrita);
  const destino = buscarCliente(e, clienteId);
  if (error || !destino || destino.autos.includes(patente)) return e;
  return {
    ...e,
    clientes: e.clientes.map((c) =>
      c.id === clienteId ? { ...c, autos: [...c.autos, patente] } : c.autos.includes(patente) ? { ...c, autos: c.autos.filter((a) => a !== patente) } : c,
    ),
  };
}

/**
 * «Recibe promos», en la ficha o con «Dar de baja» (S14). Vale para los dos
 * locales: la persona es una. Al apagarlo, sus pedidos de baja quedan atendidos.
 */
export function recibirPromos(e: Estado, clienteId: string, recibe: boolean): Estado {
  const cambiado = cambiarCliente(e, clienteId, { sinPromos: !recibe });
  if (recibe) return cambiado;
  return LOCALES.reduce(
    (x, local) =>
      cambiarLocal(x, local, (d) => ({
        avisos: d.avisos.map((a) => (a.clienteId === clienteId && a.tipo === "baja" && !a.resuelto ? { ...a, resuelto: true } : a)),
      })),
    cambiado,
  );
}
