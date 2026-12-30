import type { Ocupaciones } from "./ocupado";

const USARLA = ["pointerdown", "pointermove", "touchstart", "keydown", "wheel", "input"] as const;

/** Escucha si alguien está usando la pantalla o imprimiendo. Devuelve cómo dejar de escuchar. */
export function conectarPantalla(ventana: EventTarget, { tocar, ocupaciones }: { tocar: () => void; ocupaciones: Ocupaciones }) {
  let soltar: (() => void) | null = null;
  const imprimiendo = () => void (soltar ??= ocupaciones.registrar("impresion"));
  const dejar = () => {
    soltar?.();
    soltar = null;
  };
  // En algunos equipos «terminó» llega con el diálogo todavía a la vista: el minuto vuelve a contar.
  const impreso = () => {
    dejar();
    tocar();
  };
  // En la captura: aunque un botón frene el evento, alguien la tocó.
  const opciones = { capture: true, passive: true };
  for (const tipo of USARLA) ventana.addEventListener(tipo, tocar, opciones);
  ventana.addEventListener("beforeprint", imprimiendo);
  ventana.addEventListener("afterprint", impreso);
  return () => {
    for (const tipo of USARLA) ventana.removeEventListener(tipo, tocar, opciones);
    ventana.removeEventListener("beforeprint", imprimiendo);
    ventana.removeEventListener("afterprint", impreso);
    dejar();
  };
}
