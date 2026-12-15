import { useState } from "react";
import { deshacerYaSeTermina, marcarListo, yaSeTermina } from "@/lib/acciones";
import { MINUTO, hora, pesos } from "@/lib/formato";
import { estadoDe } from "@/lib/lugares";
import { trabajoDe } from "@/lib/negocio";
import type { Estado, Lavado } from "@/lib/tipos";
import { TARJETA } from "./Carril";
import { Chapa } from "./Chapa";
import type { Hacer } from "./Demo";

/**
 * Un auto en Lavando. «Ya se termina» (S13) libera su lugar para el que espera
 * y lo deja en Lavando hasta que se toca «Listo». «Listo» pide confirmar a quién
 * se avisa: un aviso al cliente equivocado no se borra.
 */
const minutosDesde = (ahora: number, desde: number) => {
  const n = Math.round((ahora - desde) / MINUTO);
  return n === 1 ? "1 minuto" : `${n} minutos`;
};

export function AutoAdentro({ lavado, estado, hacer }: { lavado: Lavado; estado: Estado; hacer: Hacer }) {
  const [abierto, setAbierto] = useState(false);
  const cliente = estado.clientes.find((c) => c.id === lavado.clienteId);
  if (!cliente) return null;
  const terminando = estadoDe(lavado) === "terminando";

  const liberar = () => {
    const despues = yaSeTermina(estado, lavado.id);
    const entro = despues.lavados.find((l) => l.empezo !== undefined && !l.esperando && estado.lavados.some((x) => x.id === l.id && x.esperando));
    hacer(() => despues, {
      texto: `${lavado.patente}: ya se termina, liberó su lugar.${entro ? ` Entró el ${entro.patente}.` : ""}`,
      deshacer: (e) => deshacerYaSeTermina(e, lavado.id),
    });
  };

  const avisar = () =>
    hacer((e) => marcarListo(e, lavado.id), {
      texto: `Aviso de listo en el chat del ${lavado.patente}.`,
      persona: "cliente",
    });

  return (
    <li className={TARJETA} onKeyDown={(e) => e.key === "Escape" && setAbierto(false)}>
      <div className="flex items-center gap-3">
        <Chapa patente={lavado.patente} />
        <span className="flex-1" />
        {abierto ? (
          <button key="todavia" type="button" onClick={() => setAbierto(false)} className="boton min-h-11 text-tinta-suave shadow-[inset_0_0_0_1px_var(--borde)] hover:bg-hundido">
            Todavía no
          </button>
        ) : (
          <button key="listo" type="button" onClick={() => setAbierto(true)} aria-label={`Listo, ${lavado.patente}`} className="boton boton-listo min-h-11 min-w-21 text-lg">
            Listo
          </button>
        )}
      </div>
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 text-sm leading-snug">
          <span className="block font-medium">{trabajoDe(estado, lavado)}</span>
          <span className="text-tinta-suave tabular-nums">
            {pesos(lavado.importe)} · entró {hora(lavado.empezo ?? lavado.entro)}
            <span className="sr-only">, hace {minutosDesde(estado.ahora, lavado.empezo ?? lavado.entro)}</span>
          </span>
          {cliente.nota ? (
            <span className="mt-1 flex w-fit items-center gap-1.5 rounded-md bg-ambar-suave px-2 py-0.5 text-ambar-texto">
              <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
                <path d="M12 9v4" />
                <path d="M12 17h.01" />
              </svg>
              <span className="sr-only">Nota: </span>{cliente.nota}
            </span>
          ) : null}
        </p>
        {terminando ? (
          <span className="flex shrink-0 items-center gap-1.5 text-sm font-medium whitespace-nowrap">
            <span aria-hidden className="size-1.5 rounded-full bg-listo" />
            Ya se termina
          </span>
        ) : abierto ? null : (
          <button type="button" onClick={liberar} aria-label={`Ya se termina, ${lavado.patente}`} className="boton boton-secundario min-h-10 shrink-0 px-3 text-sm whitespace-nowrap">
            Ya se termina
          </button>
        )}
      </div>
      {abierto ? (
        <div role="group" aria-label="Avisar al cliente" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[10px] bg-hundido px-3 py-2.5">
          <p className="flex-[1_1_9rem] text-sm font-medium">
            ¿Avisar al cliente del <span className="font-cartel text-base tracking-wide">{lavado.patente}</span>?
          </p>
          {/* El que tocó «Listo» sigue con el aviso. */}
          <button type="button" autoFocus onClick={avisar} className="boton boton-principal min-h-10 px-4 whitespace-nowrap">
            Sí, avisar
          </button>
        </div>
      ) : null}
    </li>
  );
}
