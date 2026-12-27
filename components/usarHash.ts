import { useSyncExternalStore } from "react";

const oyentes = new Set<() => void>();

function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  // `popstate`: el botón «atrás»; `hashchange`: la URL escrita a mano.
  window.addEventListener("popstate", avisar);
  window.addEventListener("hashchange", avisar);
  return () => {
    oyentes.delete(avisar);
    window.removeEventListener("popstate", avisar);
    window.removeEventListener("hashchange", avisar);
  };
}

/** El `#…` de la URL. En el servidor y al hidratar, vacío: así no difieren. */
export const useHash = () => useSyncExternalStore(suscribir, () => window.location.hash, () => "");

/** Cambia el `#…` sin recargar. `pushState` no avisa solo, por eso los oyentes. */
export function irAlHash(hash: string, reemplazar = false) {
  if (window.location.hash === hash) return;
  if (reemplazar) window.history.replaceState(null, "", hash);
  else window.history.pushState(null, "", hash);
  oyentes.forEach((avisar) => avisar());
}
