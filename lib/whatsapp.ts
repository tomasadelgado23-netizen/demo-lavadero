/**
 * Cómo salen hoy los WhatsApp (S7): todavía no hay un WhatsApp conectado
 * (Kapso, T8). Lo que la app «manda» queda anotado en el chat del cliente, y
 * la persona del local lo manda desde su teléfono con el enlace que abre
 * WhatsApp con el texto escrito. Nada sale solo: el cierre de las 21 no avisa
 * a nadie por su cuenta y los recordatorios esperan en Avisos.
 *
 * Este es el punto donde se engancha Kapso: cuando mande de verdad, esto
 * devuelve `true` y el servidor manda lo que hoy se abre a mano.
 */
export function whatsappManda(): boolean {
  return false;
}

/** Clientes → Seguimiento: qué es el ritmo y qué pasa cuando alguien se pasa, según si el WhatsApp sale solo (ver `whatsappManda`). */
export function explicacionDelRitmo(manda: boolean): string {
  const ritmo = "El ritmo es cada cuántos días viene cada uno.";
  return manda
    ? `${ritmo} Al pasarse, a las 21 le sale un recordatorio sin descuento; si sigue sin venir, te aparece en Avisos para recontactarlo.`
    : `${ritmo} Al pasarse, a las 21 te aparece en Avisos un recordatorio sin descuento para mandárselo; si sigue sin venir, para recontactarlo.`;
}
