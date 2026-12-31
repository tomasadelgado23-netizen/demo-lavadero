import { clienteDeLaCarga } from "../consultas";
import { analizarPatente } from "../patente";
import { normalizarTelefono } from "../telefono";
import type { Cliente, Estado } from "../tipos";

export const ERROR_TELEFONO = "Poné el celular con característica, por ejemplo 351 555 1234.";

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
 * Patente, teléfono y nombre como los escribe el encargado al cargar el auto
 * (S1): patente argentina
 * (ver `analizarPatente`), celular con característica y el nombre si no lo sabemos.
 */
export function datosDelCliente(e: Estado, datos: { patente: string; telefono: string; nombre?: string }): DatosCliente {
  const analizada = analizarPatente(datos.patente);
  const patente = analizada.normalizada;
  const nombre = datos.nombre?.trim() ?? "";
  const telefono = normalizarTelefono(datos.telefono);
  const conocido = clienteDeLaCarga(e, patente, telefono ?? "");
  const errores: ErroresCliente = {};
  if (analizada.error) errores.patente = analizada.error;
  if (!telefono) errores.telefono = ERROR_TELEFONO;
  // Que ningún cliente quede solo con el teléfono: el nombre se pide si no lo sabemos.
  if (!nombre && !conocido?.nombre) errores.nombre = "Poné el nombre del cliente.";
  return { patente, telefono, nombre, conocido, errores };
}
