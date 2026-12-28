import type { Aviso, Cliente, DatosLocal, Estado, LocalId, Mensaje } from "./tipos";

/** Cambios chicos que comparten las acciones. Siempre devuelven otro estado. */

/** Lo de un local: sus ajustes y su actividad. */
export const delLocal = (e: Estado, local: LocalId): DatosLocal => e.locales[local];

/** La única forma de escribir lo de un local: el otro queda como estaba. */
export const cambiarLocal = (
  e: Estado,
  local: LocalId,
  cambio: Partial<DatosLocal> | ((d: DatosLocal) => Partial<DatosLocal>),
): Estado => {
  const actual = e.locales[local];
  const nuevo = typeof cambio === "function" ? cambio(actual) : cambio;
  return { ...e, locales: { ...e.locales, [local]: { ...actual, ...nuevo } } };
};

/**
 * Un comando trae solo los campos que cambiaron (QA total, S21) y el resto queda
 * como está ahora: dos equipos no se pisan. Uno completo, de los de antes, pisa
 * todo como siempre. `null`: no trae ninguno, no hay nada que cambiar.
 */
export function completarCon<T extends object>(ahora: T, cambio: Partial<T>): T | null {
  const trae = Object.entries(cambio).filter(([, valor]) => valor !== undefined);
  return trae.length === 0 ? null : { ...ahora, ...(Object.fromEntries(trae) as Partial<T>) };
}

type Nuevo = Pick<Mensaje, "de" | "texto">;

const armar = (e: Estado, m: Nuevo, id = `m${e.secuencia}`): Mensaje => ({ ...m, id, hora: e.ahora });

/**
 * Un mensaje en el chat del cliente con el WhatsApp de ese local. `id`: el que
 * sale de un comando (ver `lib/comandos.ts`); sin él, el de la secuencia.
 */
export const escribir = (e: Estado, local: LocalId, clienteId: string, m: Nuevo, id?: string): Estado =>
  cambiarLocal({ ...e, secuencia: e.secuencia + 1 }, local, (d) => ({
    chats: { ...d.chats, [clienteId]: [...(d.chats[clienteId] ?? []), armar(e, m, id)] },
  }));

export const escribirDueno = (e: Estado, m: Nuevo): Estado => ({
  ...e,
  secuencia: e.secuencia + 1,
  chatDueno: [...e.chatDueno, armar(e, m)],
});

export const avisar = (e: Estado, local: LocalId, a: Pick<Aviso, "clienteId" | "tipo" | "texto">): Estado =>
  cambiarLocal({ ...e, secuencia: e.secuencia + 1 }, local, (d) => ({
    avisos: [...d.avisos, { ...a, id: `a${e.secuencia}`, hora: e.ahora, resuelto: false }],
  }));

export const cambiarCliente = (e: Estado, id: string, cambio: Partial<Cliente>): Estado => ({
  ...e,
  clientes: e.clientes.map((c) => (c.id === id ? { ...c, ...cambio } : c)),
});

export const buscarCliente = (e: Estado, id: string) => e.clientes.find((c) => c.id === id);
