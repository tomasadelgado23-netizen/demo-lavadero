import { MINUTO } from "./formato";
import type { Aviso, Cliente, Estado, Mensaje } from "./tipos";

/** Cambios chicos que comparten las acciones y el bot. Siempre devuelven otro estado. */

export const pasarUnMinuto = (e: Estado): Estado => ({ ...e, ahora: e.ahora + MINUTO });

type Nuevo = Pick<Mensaje, "de" | "texto" | "foto">;

const armar = (e: Estado, m: Nuevo): Mensaje => ({ ...m, id: `m${e.secuencia}`, hora: e.ahora });

export const escribir = (e: Estado, clienteId: string, m: Nuevo): Estado => ({
  ...e,
  secuencia: e.secuencia + 1,
  chats: { ...e.chats, [clienteId]: [...(e.chats[clienteId] ?? []), armar(e, m)] },
});

export const escribirDueno = (e: Estado, m: Nuevo): Estado => ({
  ...e,
  secuencia: e.secuencia + 1,
  chatDueno: [...e.chatDueno, armar(e, m)],
});

export const avisar = (e: Estado, a: Pick<Aviso, "clienteId" | "tipo" | "texto">): Estado => ({
  ...e,
  secuencia: e.secuencia + 1,
  avisos: [...e.avisos, { ...a, id: `a${e.secuencia}`, hora: e.ahora, resuelto: false }],
});

export const cambiarCliente = (e: Estado, id: string, cambio: Partial<Cliente>): Estado => ({
  ...e,
  clientes: e.clientes.map((c) => (c.id === id ? { ...c, ...cambio } : c)),
});

export const buscarCliente = (e: Estado, id: string) => e.clientes.find((c) => c.id === id);
