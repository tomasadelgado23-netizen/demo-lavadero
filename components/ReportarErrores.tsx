"use client";

import { useEffect } from "react";
import { reportarError } from "@/lib/errores-cliente";

/** Los errores sueltos de la ventana (sin pantalla de error que los ataje) van a `/api/errores`. Solo en producción. */
export function ReportarErrores() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    const alError = (e: ErrorEvent) => reportarError(e.error ?? e.message);
    const alRechazo = (e: PromiseRejectionEvent) => reportarError(e.reason);
    window.addEventListener("error", alError);
    window.addEventListener("unhandledrejection", alRechazo);
    return () => {
      window.removeEventListener("error", alError);
      window.removeEventListener("unhandledrejection", alRechazo);
    };
  }, []);
  return null;
}
