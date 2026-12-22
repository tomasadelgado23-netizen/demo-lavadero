"use client";

import ErrorDeLaPantalla from "./error";
import "./globals.css";

/** Si se rompe el layout de arriba de todo: la misma pantalla, con su propio documento (sin las letras del layout). */
export default function ErrorGlobal(props: { error: unknown; reset: () => void }) {
  return (
    <html lang="es-AR" className="antialiased">
      <body>
        <title>Algo se trabó</title>
        <ErrorDeLaPantalla {...props} />
      </body>
    </html>
  );
}
