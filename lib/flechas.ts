/**
 * Bajar y subir con las flechas del teclado, como en cualquier página: en la
 * notebook del local la rueda del mouse no anda (30/12/2026). El cursor suele
 * estar en un campo, y ahí el navegador no mueve la pantalla.
 */
const PASO = 80;
const TECLAS: Record<string, (alto: number) => number> = {
  ArrowDown: () => PASO,
  ArrowUp: () => -PASO,
  PageDown: (alto) => alto * 0.85,
  PageUp: (alto) => -alto * 0.85,
};
/** Donde las flechas ya hacen algo que se necesita: los renglones de un texto largo, la hora, una lista. */
const LAS_USA = 'textarea, select, [contenteditable]:not([contenteditable="false"]), input[type="time"], input[type="date"], input[type="number"], input[type="range"]';

type Tecla = Pick<KeyboardEvent, "key" | "altKey" | "ctrlKey" | "metaKey" | "shiftKey" | "defaultPrevented" | "target" | "preventDefault">;
type Zona = Pick<HTMLElement, "scrollHeight" | "clientHeight" | "scrollBy">;

/**
 * En los servicios (y demás opciones) también baja: con la flecha del navegador
 * se cambiaría el servicio sin querer. Entre opciones se sigue pasando con ← y →.
 */
export function moverConFlechas(ev: Tecla, zona: Zona | null) {
  const cuanto = TECLAS[ev.key];
  if (!cuanto || ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
  if ((ev.target as Element | null)?.closest?.(LAS_USA)) return;
  if (!zona || zona.scrollHeight <= zona.clientHeight) return;
  ev.preventDefault();
  zona.scrollBy({ top: cuanto(zona.clientHeight) });
}

/** Lo que se baja ahora: la hoja abierta o, sin hoja, la pantalla. */
export const zonaQueSeBaja = (d: Pick<Document, "querySelector">) =>
  d.querySelector<HTMLElement>(d.querySelector("dialog[open]") ? "dialog[open] .barra-con-mouse" : "main.barra-con-mouse, .barra-con-mouse");

type Medida = Pick<HTMLElement, "scrollHeight" | "clientHeight" | "scrollTop" | "offsetWidth" | "clientWidth"> & { getBoundingClientRect: () => Pick<DOMRect, "top" | "bottom" | "right"> };
export type LugarFlechas = { top: number; bottom: number; left: number; ancho: number; sube: boolean; baja: boolean };

export const ALTO_FLECHA = 56;

/**
 * Dónde van los botones ▲ y ▼: sobre las puntas de la barra, que ya tiene su hueco
 * y no tapa nada. `null`: entra todo, no entran los dos, o no hay barra (con el dedo no hace falta).
 */
export function lugarDeLasFlechas(zona: Medida | null): LugarFlechas | null {
  if (!zona) return null;
  const ancho = zona.offsetWidth - zona.clientWidth;
  const resto = zona.scrollHeight - zona.clientHeight;
  if (ancho < 30 || resto <= 1 || zona.clientHeight < 2 * ALTO_FLECHA) return null;
  const { top, bottom, right } = zona.getBoundingClientRect();
  return { top, bottom, left: right - ancho, ancho, sube: zona.scrollTop > 1, baja: zona.scrollTop < resto - 1 };
}

/** Un toque, casi una pantalla: con el pad del local no se puede dejar apretado. */
export const bajarDeAPantalla = (zona: Zona, hacia: 1 | -1, quieto: boolean) =>
  zona.scrollBy({ top: hacia * zona.clientHeight * 0.8, behavior: quieto ? "auto" : "smooth" });
