/**
 * Cómo salen hoy los WhatsApp (S7): todavía no hay un WhatsApp conectado
 * (Kapso, T8). Lo que la app «manda» queda anotado en el chat del cliente, y
 * la persona del local lo manda desde su teléfono con el enlace que abre
 * WhatsApp con el texto escrito. Nada sale solo: el cierre de las 21 no avisa
 * a nadie por su cuenta y los recordatorios esperan en Notificaciones.
 *
 * Este es el punto donde se engancha Kapso: cuando mande de verdad, esto
 * devuelve `true` y el servidor manda lo que hoy se abre a mano.
 */
export function whatsappManda(): boolean {
  return false;
}
