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

/** Lo que se toca: el botón, aunque adentro cambie el texto o el ícono. */
const TOCABLE = "button, a, label, input, select, textarea, summary";
type Clic = Pick<MouseEvent, "detail" | "timeStamp" | "clientX" | "clientY" | "target" | "preventDefault" | "stopPropagation">;
/** Un dedo no repite el punto exacto. */
const MISMO_LUGAR = 30;

/**
 * Para toda la app, antes que cualquier botón: el segundo toque de un doble toque
 * no le llega a lo que apareció en ese lugar (un adicional, el menú «⋯», otra
 * pantalla). Frena los que caen en una pausa y los que, enseguida y en el mismo
 * lugar, dan en otro botón que el primero. El teclado (`detail` 0) pasa: cada
 * botón cuida su Enter sostenido.
 */
export function crearFreno(pausa = toques) {
  let ultimo: { t: number; x: number; y: number; en: Element | null } | null = null;
  return (ev: Clic) => {
    if (ev.detail === 0) return;
    const en = (ev.target as Element | null)?.closest?.(TOCABLE) ?? null;
    const antes = ultimo;
    ultimo = { t: ev.timeStamp, x: ev.clientX, y: ev.clientY, en };
    const seguido = antes !== null && ev.timeStamp - antes.t < PAUSA_TRAS_ABRIR && Math.hypot(ev.clientX - antes.x, ev.clientY - antes.y) < MISMO_LUGAR;
    // El navegador repite en su campo el clic de un rótulo: es el mismo toque.
    const mismo = !seguido || antes.en === en || antes.en?.contains(en) || (antes.en as HTMLLabelElement | null)?.control === en;
    if (pausa.vale(ev.timeStamp) && mismo) return;
    // Un tercer toque seguido se compara con el primero, no con el botón que apareció.
    if (seguido) ultimo.en = antes.en;
    ev.preventDefault();
    ev.stopPropagation();
  };
}
