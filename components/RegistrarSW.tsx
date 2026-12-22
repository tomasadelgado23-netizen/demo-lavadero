"use client";

import { useEffect } from "react";
import { mandarArchivosUnaVez, pedirVersion } from "@/lib/pwa/cliente";

export { limpiarCacheDeLaApp } from "@/lib/pwa/cliente";

/** Registra public/sw.js para abrir la app sin internet (S4, S8). Solo en producción: en desarrollo cachear molesta. */
export function RegistrarSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(() => navigator.serviceWorker.ready)
      .then(async (registro) => {
        const sw = registro.active;
        if (!sw) return;
        const version = await pedirVersion(sw);
        // Lo que esta página ya cargó antes de que existiera el service worker, para que lo guarde.
        if (version)
          mandarArchivosUnaVez({ version, almacen: localStorage, sw, urls: () => performance.getEntriesByType("resource").map((r) => r.name) });
      })
      .catch(() => {});
  }, []);
  return null;
}
