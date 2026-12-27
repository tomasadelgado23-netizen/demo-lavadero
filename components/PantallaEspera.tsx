import { useState } from "react";

/**
 * Entró, pero todavía no hay nada para mostrar: el motivo (no se pudieron
 * traer los datos, o su usuario no tiene local asignado) y «Salir», así nunca
 * queda trabado en «Cargando…» sin salida (S3).
 */
export function PantallaEspera({ texto, salir }: { texto: string; salir: () => Promise<void> }) {
  const [error, setError] = useState<string | null>(null);
  const [saliendo, setSaliendo] = useState(false);

  const alSalir = () => {
    setSaliendo(true);
    setError(null);
    salir().then(
      () => setSaliendo(false),
      () => {
        setSaliendo(false);
        setError("No se pudo salir. Revisá la conexión.");
      },
    );
  };

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-8 text-center">
      <p role="status" className="max-w-[26rem] text-tinta-suave">{texto}</p>
      <button type="button" onClick={alSalir} disabled={saliendo} className="boton boton-secundario">
        {saliendo ? "Saliendo…" : "Salir"}
      </button>
      {error ? <p className="font-medium text-error">{error}</p> : null}
    </main>
  );
}
