import { useSyncExternalStore } from "react";

/** Desde `lg` (64rem): la semana con el panel al costado; más angosto, un día por vez (S11). */
const CONSULTA = "(min-width: 64rem)";

const suscribir = (avisar: () => void) => {
  const m = window.matchMedia(CONSULTA);
  m.addEventListener("change", avisar);
  return () => m.removeEventListener("change", avisar);
};

export const useEsEscritorio = () =>
  useSyncExternalStore(suscribir, () => window.matchMedia(CONSULTA).matches, () => true);
