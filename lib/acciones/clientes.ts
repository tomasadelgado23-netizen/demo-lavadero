import { cambiarCliente, cambiarLocal } from "../cambios";
import { recortar } from "../formato";
import type { Estado, LocalId } from "../tipos";

/** El nombre lo escribe quien conoce al cliente, cuando quiera. Vacío, se borra. */
export const nombrarCliente = (e: Estado, clienteId: string, nombre: string): Estado =>
  cambiarCliente(e, clienteId, { nombre: recortar(nombre.trim().replace(/\s+/g, " "), 60) || null });

export const verTelefonoDe = (e: Estado, local: LocalId, clienteId: string): Estado =>
  cambiarLocal(e, local, { clienteActivo: clienteId });
