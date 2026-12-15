import { clienteDeLaCarga } from "../consultas";
import { analizarPatente } from "../patente";
import { normalizarTelefono } from "../telefono";
import type { Cliente, Estado } from "../tipos";

export type ErroresCliente = Partial<Record<"patente" | "telefono" | "nombre", string>>;
export type DatosCliente = {
  patente: string;
  telefono: string | null;
  nombre: string;
  /** El cliente que ya tenemos con esa patente o ese teléfono. */
  conocido: Cliente | undefined;
  errores: ErroresCliente;
};

/**
 * Patente, teléfono y nombre como los escribe el encargado, con las mismas
 * reglas en la carga del auto y en «Reservar a mano» (S1, S11): patente AAA 000
 * o AA 000 AA, celular con característica y el nombre si no lo sabemos.
 */
export function datosDelCliente(e: Estado, datos: { patente: string; telefono: string; nombre?: string }): DatosCliente {
  const analizada = analizarPatente(datos.patente);
  const patente = analizada.normalizada;
  const nombre = datos.nombre?.trim() ?? "";
  const telefono = normalizarTelefono(datos.telefono);
  const conocido = clienteDeLaCarga(e, patente, telefono ?? "");
  const errores: ErroresCliente = {};
  if (analizada.error) errores.patente = analizada.error;
  if (!telefono) errores.telefono = "Poné el celular con característica, por ejemplo 351 555 1234.";
  // Que ningún cliente quede solo con el teléfono: el nombre se pide si no lo sabemos.
  if (!nombre && !conocido?.nombre) errores.nombre = "Poné el nombre del cliente.";
  return { patente, telefono, nombre, conocido, errores };
}
