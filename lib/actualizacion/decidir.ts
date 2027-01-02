/*
 * Cuándo se recarga sola la app al salir una versión nueva. Una pestaña abierta
 * desde ayer se trababa con lo que mandaba el servidor de hoy. Nunca a la fuerza:
 * si no es un buen momento espera, y a los 10 minutos ofrece «Actualizar».
 */

/** Sin que nadie toque la pantalla, para recargarse sola. */
export const QUIETA_MS = 60_000;
/** Un menú o una promo elegida que nadie toca hace esto quedó olvidado: ya no la hace esperar. */
export const OLVIDADA_MS = 10 * 60_000;
/** Esperando un buen momento, hasta mostrar el botón. */
export const ESPERA_BOTON_MS = 10 * 60_000;

export type Situacion = {
  /** La versión de esta pestaña y la que dijo el servidor. Si falta una, no se hace nada. */
  propia: string | undefined;
  servidor: string | null;
  /** Con sesión y trabajando: en «Entrar» o cargando no se recarga. */
  adentro: boolean;
  enLinea: boolean;
  /** Hay cambios que el servidor no confirmó. */
  sinMandar: boolean;
  /** El servidor viene fallando con esos cambios, y están guardados en el equipo: esperar no alcanza y al recargar no se pierden. */
  trabados: boolean;
  /** `sinLeer`: el aviso de lo que no se guardó, que no vuelve a salir; `aMedias`: hay algo que se perdería; `mirando`: algo que alguien tiene que ver; `abierta`: algo abierto que no se pierde, y se puede olvidar. */
  ocupada: "libre" | "abierta" | "mirando" | "aMedias" | "sinLeer";
  /** Entre lo que se perdería, hay un auto a medio cargar: puede estar en otra sección. */
  autoAMedias: boolean;
  /** Hace cuánto que nadie la toca, y hace cuánto que hay versión nueva. */
  quietaMs: number;
  esperaMs: number;
  /** Ya se recargó sola por esa versión (o no se puede anotar): una vez y basta. */
  yaRecargo: boolean;
};

export const hayNueva = (s: Pick<Situacion, "propia" | "servidor">) => Boolean(s.propia && s.servidor && s.propia !== s.servidor);

export type Freno = "sinLeer" | "sinInternet" | "sinMandar" | "auto" | "aMedias";

/** Lo que no deja recargar ni tocando «Actualizar»: se perdería algo. */
export function queLaFrena(s: Pick<Situacion, "enLinea" | "sinMandar" | "trabados" | "ocupada" | "autoAMedias">): Freno | null {
  if (s.ocupada === "sinLeer") return "sinLeer";
  if (!s.enLinea) return "sinInternet";
  if (s.sinMandar && !s.trabados) return "sinMandar";
  if (s.ocupada === "aMedias") return s.autoAMedias ? "auto" : "aMedias";
  return null;
}

export function decidir(s: Situacion): "nada" | "esperar" | "boton" | "recargar" {
  if (!hayNueva(s) || !s.adentro) return "nada";
  const suelta = s.ocupada === "libre" ? s.quietaMs >= QUIETA_MS : s.ocupada === "abierta" && s.quietaMs >= OLVIDADA_MS;
  // Sola, nunca con cambios sin mandar, aunque estén trabados: eso lo decide quien toca «Actualizar».
  if (queLaFrena(s) === null && !s.sinMandar && suelta && !s.yaRecargo) return "recargar";
  return s.esperaMs >= ESPERA_BOTON_MS ? "boton" : "esperar";
}

const TEXTO: Record<Freno, string> = {
  sinLeer: "Primero leé el aviso de abajo.",
  sinInternet: "Hace falta internet para actualizar.",
  sinMandar: "Esperá a que se guarden los cambios.",
  auto: "Primero terminá el auto que quedó a medio cargar.",
  aMedias: "Primero terminá lo que quedó a medias.",
};
export const textoDelFreno = (freno: Freno | null): string | null => (freno ? TEXTO[freno] : null);
