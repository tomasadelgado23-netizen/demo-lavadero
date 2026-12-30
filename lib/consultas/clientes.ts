import { diasEntre } from "../formato";
import { DIAS_DORMIDO } from "../negocio";
import { normalizarPatente } from "../patente";
import { enlaceWhatsApp, normalizarTelefono } from "../telefono";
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

/**
 * Los que se ven en Clientes: los del local y los importados de la planilla que
 * todavía no vinieron a ninguno. Las promos van solo a `clientesDe`.
 */
export function clientesALaVista(e: Estado, local: LocalId): Cliente[] {
  const delLocal = new Set(clientesDe(e, local).map((c) => c.id));
  const conAlgo = new Set([...e.lavados, ...(e.anulados ?? [])].map((l) => l.clienteId));
  for (const { chats } of Object.values(e.locales)) for (const id of Object.keys(chats)) if (chats[id].length > 0) conAlgo.add(id);
  return e.clientes.filter((c) => delLocal.has(c.id) || !conAlgo.has(c.id));
}

/** El chat del cliente con el WhatsApp de ese local. */
export const chatDe = (e: Estado, local: LocalId, clienteId: string): Mensaje[] => e.locales[local].chats[clienteId] ?? [];

/**
 * Lo que espera al equipo de ese local, en el orden en que llegó. Al que no recibe
 * promos no se le ofrece mandar nada: queda solo su pedido de baja. Se mira acá y no
 * se cierra el aviso, así lo ya guardado se reaplica igual y vuelve si vuelve a recibir.
 */
export function avisosAbiertos(e: Estado, local: LocalId) {
  const sinPromos = new Set(e.clientes.filter((c) => c.sinPromos).map((c) => c.id));
  return e.locales[local].avisos.filter((a) => !a.resuelto && (a.tipo === "baja" || !sinPromos.has(a.clienteId)));
}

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
 * Lo primero que le pregunten al cliente trae su ficha: patente, teléfono,
 * nombre o modelo, enteros o un pedazo. Busca entre los que se ven en ese local; sin texto, los trae a todos.
 */
export function buscarClientes(e: Estado, local: LocalId, texto: string): Cliente[] {
  const delLocal = clientesALaVista(e, local);
  return texto.trim() === "" ? delLocal : delLocal.filter(coincide(e, texto));
}

function coincide(e: Estado, texto: string) {
  const patente = normalizarPatente(texto);
  // Con letras es una patente o un nombre: sus números no se buscan como teléfono (QA total, S14).
  const comoTelefono = /\p{L}/u.test(texto) ? "" : texto;
  const telefono = normalizarTelefono(comoTelefono);
  const digitos = comoTelefono.replace(/\D/g, "");
  const nombre = sinAcentos(texto);
  // También por el modelo de cualquiera de sus autos, como lo reconoce el equipo (reunión 16/12, S6).
  const porModelo = new Set(e.lavados.filter((l) => l.modelo !== undefined && sinAcentos(l.modelo).includes(nombre)).map((l) => l.clienteId));
  return (c: Cliente) =>
    porModelo.has(c.id) ||
    (c.modelo !== undefined && sinAcentos(c.modelo).includes(nombre)) ||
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
 * Lo último que le salió solo a ese cliente por el WhatsApp del local (aviso de
 * listo, promo, recordatorio), para mandarlo de verdad desde el WhatsApp propio
 * (S22). `null` si no salió nada o el teléfono es de ejemplo.
 */
export function enlaceParaMandar(e: Estado, local: LocalId, clienteId: string): string | null {
  const cliente = e.clientes.find((c) => c.id === clienteId);
  const ultimo = chatDe(e, local, clienteId).findLast((m) => m.de === "bot");
  return cliente && ultimo ? enlaceWhatsApp(cliente.telefono, ultimo.texto) : null;
}
