import { avisar, buscarCliente, cambiarLocal, delLocal, escribir, pasarUnMinuto } from "./cambios";
import { recibirPromos } from "./acciones/clientes";
import { pideBaja } from "./interprete";
import type { Estado, LocalId } from "./tipos";

/**
 * Un mensaje del cliente al WhatsApp de `local` (S14): queda en su chat, a su
 * hora. Nadie le contesta solo y la demo no lo muestra (S22). Si pide la BAJA,
 * el encargado recibe el aviso y decide: la baja no se da sola.
 */
export function recibirDeCliente(e: Estado, local: LocalId, clienteId: string, entrada: string): Estado {
  const texto = entrada.trim();
  if (texto === "") return e;
  const x = escribir(pasarUnMinuto(e), local, clienteId, { de: "cliente", texto });
  const yaPidio = delLocal(x, local).avisos.some((a) => a.clienteId === clienteId && a.tipo === "baja" && !a.resuelto);
  if (!pideBaja(texto) || yaPidio || buscarCliente(x, clienteId)?.sinPromos) return x;
  return avisar(x, local, { clienteId, tipo: "baja", texto });
}

export const resolverAviso = (e: Estado, local: LocalId, avisoId: string): Estado =>
  cambiarLocal(e, local, (d) => ({ avisos: d.avisos.map((a) => (a.id === avisoId ? { ...a, resuelto: true } : a)) }));

/** «Dar de baja»: deja de recibir promos y recordatorios en los dos locales. No se le escribe. */
export function darDeBaja(e: Estado, local: LocalId, avisoId: string): Estado {
  const aviso = delLocal(e, local).avisos.find((a) => a.id === avisoId && a.tipo === "baja" && !a.resuelto);
  return aviso ? recibirPromos(e, aviso.clienteId, false) : e;
}
