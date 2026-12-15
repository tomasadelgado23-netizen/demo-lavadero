import { diasEntre } from "../formato";
import { DIAS_DORMIDO } from "../negocio";
import { normalizarPatente } from "../patente";
import { normalizarTelefono } from "../telefono";
import type { Cliente, Estado, LocalId, Mensaje } from "../tipos";
import { ultimosLavados } from "./lavados";

/**
 * Los clientes de un local: los que lavaron ahí o le escribieron a su WhatsApp.
 * El que fue a los dos aparece en los dos (S32).
 */
export function clientesDe(e: Estado, local: LocalId): Cliente[] {
  const { chats } = e.locales[local];
  const conLavado = new Set(e.lavados.filter((l) => l.local === local).map((l) => l.clienteId));
  return e.clientes.filter((c) => conLavado.has(c.id) || (chats[c.id]?.length ?? 0) > 0);
}

/** El chat del cliente con el WhatsApp de ese local. */
export const chatDe = (e: Estado, local: LocalId, clienteId: string): Mensaje[] => e.locales[local].chats[clienteId] ?? [];

/** Lo que espera al equipo de ese local, en el orden en que llegó. */
export const avisosAbiertos = (e: Estado, local: LocalId) => e.locales[local].avisos.filter((a) => !a.resuelto);

/**
 * Los clientes con ese celular, como lo escriba el encargado. Vacío si no es un
 * teléfono. De los dos locales: la persona es la misma.
 */
export function clientesConTelefono(e: Estado, entrada: string): Cliente[] {
  const telefono = normalizarTelefono(entrada);
  return telefono ? e.clientes.filter((c) => c.telefono === telefono) : [];
}

const sinAcentos = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/**
 * Lo primero que le pregunten al cliente trae su ficha: patente, teléfono o
 * nombre, enteros o un pedazo. Busca entre los clientes del local; sin texto, los trae a todos.
 */
export function buscarClientes(e: Estado, local: LocalId, texto: string): Cliente[] {
  const delLocal = clientesDe(e, local);
  return texto.trim() === "" ? delLocal : delLocal.filter(coincide(texto));
}

/**
 * Para «Reservar a mano» (S11): los clientes del negocio, de los dos locales y
 * también los que solo reservaron, con la misma búsqueda. Sin texto, ninguno.
 */
export const buscarEnElNegocio = (e: Estado, texto: string): Cliente[] =>
  texto.trim() === "" ? [] : e.clientes.filter(coincide(texto));

function coincide(texto: string) {
  const patente = normalizarPatente(texto);
  const telefono = normalizarTelefono(texto);
  const digitos = texto.replace(/\D/g, "");
  const nombre = sinAcentos(texto);
  return (c: Cliente) =>
    (patente !== "" && c.autos.some((a) => a.includes(patente))) ||
    (telefono !== null && c.telefono === telefono) ||
    (digitos.length >= 3 && c.telefono.includes(digitos)) ||
    (c.nombre !== null && sinAcentos(c.nombre).includes(nombre));
}

export type Dormido = { cliente: Cliente; dias: number };

/** Los que no vienen hace más de 30 días, del que más falta al que menos. */
export function clientesDormidos(e: Estado): Dormido[] {
  const ultimos = ultimosLavados(e);
  const adentro = new Set(e.lavados.filter((l) => l.listo === null).map((l) => l.clienteId));
  return e.clientes
    .flatMap((cliente) => {
      const listo = ultimos.get(cliente.id)?.listo;
      if (!listo || adentro.has(cliente.id)) return [];
      const dias = diasEntre(listo, e.ahora);
      return dias > DIAS_DORMIDO ? [{ cliente, dias }] : [];
    })
    .sort((a, b) => b.dias - a.dias);
}

/** A quiénes se les puede mandar: ni bajas, ni promos en los últimos 30 días. */
export const destinatariosPromo = (e: Estado) =>
  clientesDormidos(e).filter(
    ({ cliente: c }) => !c.sinPromos && (c.promoEn === null || diasEntre(c.promoEn, e.ahora) > DIAS_DORMIDO),
  );

/**
 * Espera respuesta (S9): lo último lo escribió el cliente, o el bot se lo pasó
 * al encargado y nadie le contestó todavía.
 */
export function esperaRespuesta(e: Estado, local: LocalId, clienteId: string): boolean {
  if (chatDe(e, local, clienteId).at(-1)?.de === "cliente") return true;
  return e.locales[local].avisos.some((a) => a.clienteId === clienteId && a.tipo === "persona" && !a.resuelto);
}

export type Conversacion = { cliente: Cliente; ultimo: Mensaje; espera: boolean };

/**
 * Los chats del WhatsApp de ese local, el del último mensaje arriba. A la misma
 * hora, manda el orden en que se escribió (lo lleva el id: `m-3`, `m12`).
 */
export function conversaciones(e: Estado, local: LocalId): Conversacion[] {
  const orden = (m: Mensaje) => Number(m.id.slice(1)) || 0;
  return e.clientes
    .flatMap((cliente) => {
      const ultimo = chatDe(e, local, cliente.id).at(-1);
      return ultimo ? [{ cliente, ultimo, espera: esperaRespuesta(e, local, cliente.id) }] : [];
    })
    .sort((a, b) => b.ultimo.hora - a.ultimo.hora || orden(b.ultimo) - orden(a.ultimo));
}
