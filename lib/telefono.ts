/**
 * Deja el celular argentino en 10 dígitos (área + número), como lo escriba el
 * encargado: con 0, con 15, con +54 9. Devuelve `null` si no es un teléfono.
 */
export function normalizarTelefono(entrada: string): string | null {
  let d = entrada.replace(/\D/g, "");
  if (d.length > 10 && d.startsWith("54")) d = d.slice(2);
  if (d.length > 10 && d.startsWith("9")) d = d.slice(1);
  if (d.startsWith("0")) d = d.slice(1);
  if (d.length === 12) {
    // El 15 va después del área, que tiene 2 (11), 3 (351) o 4 dígitos (3541).
    const area = d.startsWith("11") ? 2 : [3, 4].find((n) => d.startsWith("15", n));
    if (area && d.startsWith("15", area)) d = d.slice(0, area) + d.slice(area + 2);
  }
  return d.length === 10 ? d : null;
}

/** Las características de tres cifras. Fuera de estas y del 11, tienen cuatro (Carlos Paz, 3541). */
const DE_TRES = /^(?:22[013]|23[067]|249|26[01346]|280|29[1789]|336|34[1-358]|35[138]|36[24]|37[069]|38[013578])/;

/** «351 555 0142», «3541 55 0142»: de a partes, para compararlo con el del cliente. */
export function telefonoLegible(telefono: string): string {
  if (!/^\d{10}$/.test(telefono)) return telefono;
  const area = telefono.startsWith("11") ? 2 : DE_TRES.test(telefono) ? 3 : 4;
  return `${telefono.slice(0, area)} ${telefono.slice(area, 6)} ${telefono.slice(6)}`;
}

/**
 * Va directo a api.whatsapp.com y no por wa.me: la redirección de wa.me vuelve a
 * escribir el texto y cambia cada emoji por «�» (lo vio Tomás en el aviso de
 * listo). El texto se codifica entero y una sola vez.
 */
const ENVIAR = "https://api.whatsapp.com/send";

/** Enlace para mandar el mensaje desde el WhatsApp del teléfono (S7). */
export function enlaceWhatsApp(telefono: string, texto: string): string {
  return `${ENVIAR}?phone=549${telefono}&text=${encodeURIComponent(texto)}`;
}

/** «Escribirle» (S22): abre el chat de ese cliente en el WhatsApp propio, sin texto. */
export const enlaceChat = (telefono: string): string => `${ENVIAR}?phone=549${telefono}`;

/** Abre WhatsApp con el texto escrito y deja elegir a quién mandárselo: no lleva ningún número. */
export const enlaceParaElegir = (texto: string) => `${ENVIAR}?text=${encodeURIComponent(texto)}`;
