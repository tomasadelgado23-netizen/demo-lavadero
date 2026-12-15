import { useSyncExternalStore } from "react";

/** Desde `lg` (64rem): el Mostrador con sus tres carriles; más angosto, un paso por vez con pestañas (S12). */
const CONSULTA = "(min-width: 64rem)";

const suscribir = (avisar: () => void) => {
  const m = window.matchMedia(CONSULTA);
  m.addEventListener("change", avisar);
  return () => m.removeEventListener("change", avisar);
};

export const useEsEscritorio = () =>
  useSyncExternalStore(suscribir, () => window.matchMedia(CONSULTA).matches, () => true);
