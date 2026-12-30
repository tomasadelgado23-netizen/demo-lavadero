import type { Novedad } from "@/components/tipos-app";

/**
 * Abre WhatsApp con el mensaje escrito en el mismo toque: sin un segundo botón
 * abajo. Hay que llamarla dentro del toque, o el navegador la frena. Devuelve la
 * confirmación: si no se abrió, lo dice; si fue el navegador, lleva el enlace
 * para tocarlo a mano.
 */
export function abrirWhatsApp(enlace: string | null, texto: string): Novedad {
  if (enlace === null) return { texto: `${texto} No se abrió WhatsApp: falta el teléfono.` };
  const ventana = window.open(enlace, "_blank");
  if (!ventana) return { texto: `${texto} Falta mandarle el mensaje.`, enlace };
  // La página de WhatsApp no necesita (ni debe) alcanzar a la app.
  ventana.opener = null;
  return { texto };
}
