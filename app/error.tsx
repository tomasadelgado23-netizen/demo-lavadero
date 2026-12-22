"use client";

import { useEffect } from "react";
import { reportarError } from "@/lib/errores-cliente";

/** Si «Volver a la pantalla» la trae de nuevo enseguida, `reset()` no alcanzó: se recarga. */
const REINTENTO_FALLIDO_MS = 15_000;
let ultimoReintento = 0;

/**
 * Lo que se rompe al dibujar la pantalla (S1 del QA) cae acá, en vez de en
 * «This page couldn't load». Lo cargado no se pierde: lo que falta mandar
 * está en IndexedDB, así que recargar es seguro.
 */
export default function ErrorDeLaPantalla({ error, reset }: { error: unknown; reset: () => void }) {
  useEffect(() => {
    // Igual que ReportarErrores: en desarrollo el error ya se ve en la consola.
    if (process.env.NODE_ENV === "production") reportarError(error);
  }, [error]);

  const volver = () => {
    if (Date.now() - ultimoReintento < REINTENTO_FALLIDO_MS) return location.reload();
    ultimoReintento = Date.now();
    try {
      reset();
    } catch {
      location.reload();
    }
  };

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 py-8 text-center">
      <p role="alert" className="max-w-[26rem] text-lg text-tinta">
        Algo se trabó en la pantalla. Lo que cargaste está guardado.
      </p>
      <button type="button" onClick={volver} className="boton boton-principal">
        Volver a la pantalla
      </button>
    </main>
  );
}
