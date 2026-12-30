"use client";

import { useEffect } from "react";
import { reportarError } from "@/lib/errores-cliente";

/**
 * Lo que se rompe al dibujar la pantalla (S1 del QA) cae acá, en vez de en
 * «This page couldn't load». El botón recarga siempre: si se trabó por una
 * versión vieja, el primer toque trae la nueva. Lo cargado no se pierde: lo que
 * falta mandar está en IndexedDB.
 */
export default function ErrorDeLaPantalla({ error }: { error: unknown }) {
  useEffect(() => {
    // Igual que ReportarErrores: en desarrollo el error ya se ve en la consola.
    if (process.env.NODE_ENV === "production") reportarError(error);
  }, [error]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 py-8 text-center">
      <p role="alert" className="max-w-[26rem] text-lg text-tinta">
        Algo se trabó en la pantalla. Lo que cargaste está guardado.
      </p>
      <button type="button" onClick={() => location.reload()} className="boton boton-principal">
        Volver a la pantalla
      </button>
    </main>
  );
}
