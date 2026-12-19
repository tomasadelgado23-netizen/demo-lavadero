"use client";

import { useEffect } from "react";

/** Registra public/sw.js para abrir la app sin internet (S4, S8). Solo en producción: en desarrollo cachear molesta. */
export function RegistrarSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(() => navigator.serviceWorker.ready)
      .then((registro) => {
        // Lo que esta página ya cargó antes de que existiera el service worker, para que lo guarde.
        const urls = performance.getEntriesByType("resource").map((r) => r.name);
        registro.active?.postMessage({ tipo: "guardar", urls });
      })
      .catch(() => {});
  }, []);
  return null;
}
