/**
 * Pausas contra el doble toque (QA final, S3 y S4). Al pasar un auto, su tarjeta
 * se va y la de abajo sube al mismo lugar: el segundo toque le caía a otro auto.
 */
export const PAUSA_TRAS_ACCION = 700;
/** Al abrir una pregunta, el botón que la cierra aparece en el mismo lugar. */
export const PAUSA_TRAS_ABRIR = 400;

/**
 * Cada función dice si el toque vale (y lo anota) o hay que ignorarlo. `t` es
 * `ev.timeStamp`: la hora del toque que da el navegador, también con el teclado.
 */
export function crearToques() {
  let ultimaAccion = -Infinity;
  let ultimoAbrir = -Infinity;
  const vale = (t: number) => !(t - ultimaAccion < PAUSA_TRAS_ACCION || t - ultimoAbrir < PAUSA_TRAS_ABRIR);
  return {
    /** Solo mira, sin pausar nada: ir a otra sección, «Deshacer». */
    vale,
    /** Algo que saca la tarjeta de su lugar: «A secado», «Listo y avisar». */
    accion(t: number) {
      if (!vale(t)) return false;
      ultimaAccion = t;
      return true;
    },
    /** Abrir o cerrar una hoja o una pregunta. */
    abrir(t: number) {
      if (!vale(t)) return false;
      ultimoAbrir = t;
      return true;
    },
  };
}

/** Una sola pausa para toda la pantalla: las tarjetas, las hojas, el aviso y la barra de abajo. */
export const toques = crearToques();

/**
 * Para toda la app, antes que cualquier botón: el segundo toque de un doble toque
 * no le llega a lo que apareció en ese lugar (un adicional, el menú «⋯», otra
 * hoja). El teclado (`detail` 0) pasa: cada botón cuida su Enter sostenido.
 */
export function frenarDobleToque(ev: Pick<MouseEvent, "detail" | "timeStamp" | "preventDefault" | "stopPropagation">, pausa = toques) {
  if (ev.detail === 0 || pausa.vale(ev.timeStamp)) return;
  ev.preventDefault();
  ev.stopPropagation();
}
