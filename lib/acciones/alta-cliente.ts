import { cambiarCliente } from "../cambios";
import { analizarPatente } from "../patente";
import { ERROR_MODELO, leerModelo } from "../salida";
import { normalizarTelefono } from "../telefono";
import type { Cliente, Estado } from "../tipos";
import { nombrarCliente } from "./clientes";
import { ERROR_TELEFONO } from "./datos-cliente";

/** Un cliente de la planilla (S6, Q1): teléfono y nombre; patente y modelo solo si se reconocen. */
export type DatosAltaCliente = { nombre: string | null; telefono: string; patente?: string; modelo?: string };
export type ErroresAlta = Partial<Record<"telefono" | "patente" | "modelo", string>>;
export type ResultadoAlta = { ok: true; estado: Estado } | { ok: false; errores: ErroresAlta };

/**
 * Da de alta un cliente sin auto adentro. Si el teléfono ya es de alguien, le
 * suma la patente y completa el nombre y el modelo que falten: nunca pisa lo
 * que ya tiene. Una patente que ya es de otro cliente no se suma. Sin nada que
 * cambiar devuelve el mismo estado (no corresponde). `id`: el del comando.
 */
export function altaCliente(e: Estado, datos: DatosAltaCliente, id: string): ResultadoAlta {
  const telefono = normalizarTelefono(datos.telefono);
  const analizada = datos.patente === undefined ? null : analizarPatente(datos.patente);
  const modelo = leerModelo(datos.modelo ?? "");
  const errores: ErroresAlta = {};
  if (!telefono) errores.telefono = ERROR_TELEFONO;
  if (analizada?.error) errores.patente = analizada.error;
  if (modelo === undefined) errores.modelo = ERROR_MODELO;
  if (Object.keys(errores).length > 0 || !telefono) return { ok: false, errores };

  const conocido = e.clientes.find((c) => c.telefono === telefono);
  const patente = analizada && !e.clientes.some((c) => c.id !== conocido?.id && c.autos.includes(analizada.normalizada)) ? analizada.normalizada : null;

  if (!conocido) {
    const nuevo: Cliente = {
      id, autos: patente ? [patente] : [], telefono, nombre: null, habitual: false, sinPromos: false, descuento: null, promoEn: null, nota: null,
      ...(modelo ? { modelo } : {}),
    };
    const creado = { ...e, clientes: [...e.clientes, nuevo] };
    return { ok: true, estado: datos.nombre?.trim() ? nombrarCliente(creado, id, datos.nombre) : creado };
  }

  const cambio: Partial<Cliente> = {};
  if (patente && !conocido.autos.includes(patente)) cambio.autos = [...conocido.autos, patente];
  if (modelo && !conocido.modelo) cambio.modelo = modelo;
  const conCambio = Object.keys(cambio).length > 0 ? cambiarCliente(e, conocido.id, cambio) : e;
  const nombrar = !conocido.nombre && datos.nombre?.trim();
  return { ok: true, estado: nombrar ? nombrarCliente(conCambio, conocido.id, datos.nombre!) : conCambio };
}
