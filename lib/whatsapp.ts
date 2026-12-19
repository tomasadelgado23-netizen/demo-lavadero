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

/**
 * Clientes → Seguimiento: la explicación de arriba y lo que falta con cada
 * atrasado. Salen del mismo `manda` (ver `whatsappManda`), así no se contradicen.
 */
export function textosDelRecordatorio(manda: boolean): { explicacion: string; pendiente: string } {
  const ritmo = "El ritmo es cada cuántos días viene cada uno.";
  return manda
    ? {
        explicacion: `${ritmo} Al pasarse, a las 21 le sale un recordatorio sin descuento; si sigue sin venir, te aparece en Notificaciones para recontactarlo.`,
        pendiente: "El recordatorio sale con el cierre de las 21",
      }
    : {
        explicacion: `${ritmo} Al pasarse, a las 21 te aparece en Notificaciones un recordatorio sin descuento para mandárselo; si sigue sin venir, para recontactarlo.`,
        pendiente: "A las 21 te aparece en Notificaciones para mandarle el recordatorio",
      };
}
