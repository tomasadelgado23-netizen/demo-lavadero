import { useState } from "react";
import { marcarListo, pasarASecado } from "@/lib/acciones";
import { enlaceParaMandar } from "@/lib/consultas";
import { SIN_LUGAR_SECADO, avisoSecadoLleno } from "@/lib/etapas";
import { MINUTO, hora, pesos } from "@/lib/formato";
import { estadoDe } from "@/lib/lugares";
import { trabajoDe } from "@/lib/negocio";
import type { Estado, Lavado } from "@/lib/tipos";
import { Salida, TARJETA } from "./Carril";
import { ChapaYModelo } from "./Chapa";
import type { Hacer } from "./Demo";

/**
 * Un auto en Lavando o en Secado. En Lavando ocupa su lugar hasta pasar a
 * secado o tocar «Listo» (S16): ahí entra el que espera. Con el secado lleno,
 * «A secado» avisa que no hay lugar y el auto sigue en Lavando (reunión 16/12,
 * S1). «Listo» pregunta si se avisa al cliente: hay clientes que esperan en el
 * local (S2). Un aviso al cliente equivocado no se borra.
 */
const minutosDesde = (ahora: number, desde: number) => {
  const n = Math.round((ahora - desde) / MINUTO);
  return n === 1 ? "1 minuto" : `${n} minutos`;
};

export function AutoAdentro({ lavado, estado, hacer }: { lavado: Lavado; estado: Estado; hacer: Hacer }) {
  const [abierto, setAbierto] = useState(false);
  const cliente = estado.clientes.find((c) => c.id === lavado.clienteId);
  if (!cliente) return null;
  const enSecado = estadoDe(lavado) === "secado";
  const secadoLleno = enSecado ? null : avisoSecadoLleno(estado, lavado.local);
  const desde = enSecado ? (lavado.secado ?? lavado.entro) : (lavado.empezo ?? lavado.entro);

  // El aviso «sale» por WhatsApp: la confirmación ofrece abrirlo en el WhatsApp propio (S22).
  const avisar = () =>
    hacer((e) => marcarListo(e, lavado.id, true), {
      texto: `Aviso de listo para el ${lavado.patente}.`,
      persona: "cliente",
      enlace: enlaceParaMandar(marcarListo(estado, lavado.id, true), lavado.local, lavado.clienteId),
    });
  const sinAvisar = () => hacer((e) => marcarListo(e, lavado.id, false), { texto: `${lavado.patente} listo, sin avisar al cliente.` });
  const aSecado = () => hacer((e) => pasarASecado(e, lavado.id), { texto: `${lavado.patente} pasó a secado.` });

  return (
    <li className={TARJETA} onKeyDown={(e) => e.key === "Escape" && setAbierto(false)}>
      {/* En una columna angosta, los botones bajan a su propia fila en vez de cortarse. */}
      <div className="flex flex-wrap items-center gap-2">
        <ChapaYModelo patente={lavado.patente} modelo={lavado.modelo} />
        <div className="ml-auto flex flex-wrap justify-end gap-2">
          {abierto ? (
            <button key="todavia" type="button" onClick={() => setAbierto(false)} className="boton min-h-11 text-tinta-suave shadow-[inset_0_0_0_1px_var(--borde)] hover:bg-hundido">
              Todavía no
            </button>
          ) : (
            <>
              {enSecado ? null : (
                <button
                  key="secado"
                  type="button"
                  onClick={aSecado}
                  disabled={secadoLleno !== null}
                  title={secadoLleno ?? undefined}
                  aria-label={secadoLleno ? `${secadoLleno} ${lavado.patente}` : `A secado, ${lavado.patente}`}
                  className="boton boton-secundario min-h-11 px-3 whitespace-nowrap disabled:opacity-60"
                >
                  {secadoLleno ? SIN_LUGAR_SECADO : "A secado"}
                </button>
              )}
              <button key="listo" type="button" onClick={() => setAbierto(true)} aria-label={`Listo, ${lavado.patente}`} className="boton boton-listo min-h-11 min-w-21 text-lg">
                Listo
              </button>
            </>
          )}
        </div>
      </div>
      <p className="min-w-0 text-sm leading-snug">
        <span className="block font-medium">{trabajoDe(estado, lavado)}</span>
        <span className="text-tinta-suave tabular-nums">
          {pesos(lavado.importe)} · {enSecado ? "a secado" : "entró"} {hora(desde)}
          <span className="sr-only">, hace {minutosDesde(estado.ahora, desde)}</span>
        </span>
        <span className="block text-tinta-suave tabular-nums empty:hidden"><Salida lavado={lavado} ahora={estado.ahora} /></span>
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
      {abierto ? (
        // Abajo de un carril largo o en el celular, la pregunta quedaría tapada: se acerca sola (como «Cobrar»).
        <div
          ref={(el) => el?.scrollIntoView({ block: "nearest" })}
          role="group"
          aria-label="Avisar al cliente"
          className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[10px] bg-hundido px-3 py-2.5 max-lg:scroll-mb-20"
        >
          <p className="flex-[1_1_100%] text-sm font-medium">
            ¿Le avisamos por WhatsApp al cliente del <span className="font-cartel text-base tracking-wide">{lavado.patente}</span>?
          </p>
          {/* El que tocó «Listo» sigue con el aviso; si el cliente espera en el local, no hace falta. */}
          <button type="button" autoFocus onClick={avisar} className="boton boton-principal min-h-10 px-4 whitespace-nowrap">
            Listo y avisar
          </button>
          <button type="button" onClick={sinAvisar} className="boton boton-secundario min-h-10 px-4 whitespace-nowrap">
            Listo sin avisar
          </button>
        </div>
      ) : null}
    </li>
  );
}
