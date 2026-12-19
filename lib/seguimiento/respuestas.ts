import { cambiarCliente, delLocal, escribir, pasarUnMinuto } from "../cambios";
import * as mensajes from "../mensajes";
import { DESCUENTO_RECONTACTO } from "../negocio";
import type { Aviso, Cliente, Contacto, Estado, LocalId } from "../tipos";
import { anotarContacto, puedeContactar, seguimientoDe, perdidos } from "./etapas";
import { mandarRecordatorio, resolver } from "./seguir";

/** El aviso abierto y dónde está su cliente, o nada si ya no corresponde. */
function delAviso(e: Estado, local: LocalId, avisoId: string, tipo: Aviso["tipo"]) {
  const aviso = delLocal(e, local).avisos.find((a) => a.id === avisoId && a.tipo === tipo && !a.resuelto);
  const s = aviso && seguimientoDe(e, local, aviso.clienteId);
  return aviso && s ? { aviso, s } : null;
}

const cerrar = (e: Estado, local: LocalId, avisoId: string): Estado => resolver(e, local, (a) => a.id === avisoId);

/**
 * El dueño aprobó el recordatorio: sale ahora, aunque haya otro mensaje reciente (lo decidió él).
 * `origen` (acá y abajo): el id del comando, del que sale el id de cada mensaje.
 */
export function aprobarRecordatorio(e: Estado, local: LocalId, avisoId: string, origen?: string): Estado {
  const hallado = delAviso(e, local, avisoId, "recordatorio");
  if (!hallado) return e;
  return cerrar(mandarRecordatorio(pasarUnMinuto(e), local, hallado.s, origen), local, avisoId);
}

/** Le manda la promo con descuento. Lo que se promete se cumple: queda guardado para su próximo lavado. */
function mandarPromo(e: Estado, local: LocalId, cliente: Cliente, tipo: Contacto["tipo"], idMensaje?: string): Estado {
  const descuento = Math.max(cliente.descuento ?? 0, DESCUENTO_RECONTACTO);
  const texto = mensajes.promoRecontacto(cliente, delLocal(e, local).seguimiento.textoPromo, descuento, e.negocio);
  const marcado = cambiarCliente(e, cliente.id, { descuento, promoEn: e.ahora });
  return anotarContacto(escribir(marcado, local, cliente.id, { de: "bot", texto }, idMensaje), local, cliente.id, tipo);
}

export function mandarPromoRecontacto(e: Estado, local: LocalId, avisoId: string, origen?: string): Estado {
  const hallado = delAviso(e, local, avisoId, "recontactar");
  if (!hallado) return e;
  return cerrar(mandarPromo(pasarUnMinuto(e), local, hallado.s.cliente, "recontacto", origen), local, avisoId);
}

/** Le escribe una persona del lavadero desde su WhatsApp (S22: se abre su chat en WhatsApp): cuenta como recontactado. */
export function escribirle(e: Estado, local: LocalId, avisoId: string): Estado {
  const hallado = delAviso(e, local, avisoId, "recontactar");
  if (!hallado) return e;
  return cerrar(anotarContacto(e, local, hallado.s.cliente.id, "recontacto"), local, avisoId);
}

/** La promo a los perdidos, para mandar a todos de una vez desde el teléfono (S7): sin nombre y con el descuento de recontacto. */
export const textoPerdidosParaTodos = (e: Estado, local: LocalId): string =>
  mensajes.promoRecontacto(mensajes.PARA_TODOS, delLocal(e, local).seguimiento.textoPromo, DESCUENTO_RECONTACTO, e.negocio);

/** Una campaña puntual a la lista de perdidos del local. Saltea al que recibió otro mensaje de venta hace poco. */
export function mandarAPerdidos(e: Estado, local: LocalId, origen?: string): Estado {
  const lista = perdidos(e, local).filter((s) => puedeContactar(e, local, s.cliente.id));
  if (lista.length === 0) return e;
  return lista.reduce((x, s) => mandarPromo(x, local, s.cliente, "promo", origen && `${origen}:${s.cliente.id}`), pasarUnMinuto(e));
}
