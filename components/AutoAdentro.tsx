import { useState } from "react";
import { marcarListo } from "@/lib/acciones";
import { MINUTO, hora, pesos } from "@/lib/formato";
import { achicarFoto } from "@/lib/navegador";
import { nombreTrabajo } from "@/lib/negocio";
import type { Estado, Lavado } from "@/lib/tipos";
import { Chapa } from "./Chapa";
import type { Hacer } from "./Demo";

export function AutoAdentro({ lavado, estado, hacer }: { lavado: Lavado; estado: Estado; hacer: Hacer }) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cliente = estado.clientes.find((c) => c.id === lavado.clienteId);
  if (!cliente) return null;

  const avisar = (foto: string) =>
    hacer((e) => marcarListo(e, lavado.id, foto), {
      texto: `Aviso enviado al cliente del ${cliente.patente}.`,
      persona: "cliente",
    });

  const usarFoto = async (archivo: File | undefined) => {
    if (!archivo) return;
    try {
      avisar(await achicarFoto(archivo));
    } catch {
      setError("No se pudo leer la foto. Sacá otra o usá la de ejemplo.");
    }
  };

  return (
    <li className="py-3.5">
      <div className="flex items-center gap-4">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-x-4 gap-y-1.5 sm:flex-row sm:items-center">
        <Chapa patente={cliente.patente} />
        <p className="leading-snug">
          <span className="block font-semibold">{nombreTrabajo(lavado.servicio, lavado.extras)}</span>
          <span className="text-tinta-suave tabular-nums">
            {pesos(lavado.importe)} · entró {hora(lavado.entro)}
            <span className="sr-only">, hace {Math.round((estado.ahora - lavado.entro) / MINUTO)} minutos</span>
          </span>
          {cliente.nota ? (
            <span className="mt-1 block w-fit rounded bg-gamuza-suave px-2 py-0.5 font-semibold">
              <span className="sr-only">Nota: </span>⚠ {cliente.nota}
            </span>
          ) : null}
        </p>
        </div>
        {abierto ? (
          <button type="button" onClick={() => setAbierto(false)} className="boton text-tinta-suave">
            Todavía no
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setAbierto(true)}
            aria-label={`Listo, ${cliente.patente}`}
            className="boton boton-principal min-w-24 text-lg"
          >
            Listo
          </button>
        )}
      </div>
      {abierto ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <label className="boton boton-principal flex-1 cursor-pointer whitespace-nowrap has-focus-visible:outline-3 has-focus-visible:outline-petroleo-claro">
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => void usarFoto(e.target.files?.[0])}
            />
            Sacar foto y avisar
          </label>
          <button type="button" onClick={() => avisar("ejemplo")} className="boton boton-secundario flex-1 whitespace-nowrap">
            Usar foto de ejemplo
          </button>
          {error ? <p role="alert" className="w-full font-medium text-error">{error}</p> : null}
        </div>
      ) : null}
    </li>
  );
}
