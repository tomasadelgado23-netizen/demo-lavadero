import type { MouseEvent } from "react";
import { hora, pesos } from "@/lib/formato";
import { MEDIOS, nombreMedio } from "@/lib/negocio";
import type { Lavado, MedioId } from "@/lib/tipos";
import { Chapa } from "./Chapa";

/**
 * Un auto por cobrar en una línea: la patente, el monto y el servicio, y
 * «Cobrar», que abre los cuatro medios (S5, opción b de Tomás). Cobrar lleva dos
 * toques: «Cobrar» y cómo pagó.
 */
export function FilaPorCobrar(props: {
  lavado: Lavado;
  trabajo: string;
  abierta: boolean;
  alAbrir: (ev: MouseEvent) => void;
  alCobrar: (ev: MouseEvent, medio: MedioId) => void;
}) {
  const { lavado: l, trabajo, abierta, alAbrir, alCobrar } = props;
  const grupo = `medios-${l.id}`;
  return (
    <li className="py-1.5">
      <div className="flex items-center gap-x-3 max-sm:gap-x-2">
        <Chapa patente={l.patente} chica />
        {/* En el celular, el servicio va abajo y entero, en letra más chica: cortado no se sabe qué se cobra (T9). */}
        <div className="min-w-0 flex-1 leading-snug">
          <p className="sm:truncate" title={trabajo}>
            <span className="font-mono font-medium tabular-nums max-sm:text-[0.9375rem]">{pesos(l.importe)}</span>
            <span className="text-tinta-suave max-sm:hidden"> · {trabajo}</span>
            <span className="text-tinta-tenue tabular-nums max-sm:hidden"> · listo {hora(l.listo ?? 0)}</span>
          </p>
          <p className="text-[0.8125rem] leading-tight text-tinta-suave sm:hidden">{trabajo}</p>
        </div>
        <button
          type="button"
          onClick={alAbrir}
          aria-expanded={abierta}
          aria-controls={grupo}
          className={`boton shrink-0 px-4 max-sm:px-3 ${abierta ? "boton-secundario text-tinta-suave" : "boton-fuerte"}`}
        >
          {abierta ? "Cerrar" : "Cobrar"}
        </button>
      </div>
      {abierta ? (
        <div id={grupo} role="group" aria-label={`Cómo pagó el ${l.patente}`} className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MEDIOS.map((m) => (
            <button key={m} type="button" onClick={(ev) => alCobrar(ev, m)} className="boton boton-secundario whitespace-nowrap">
              {nombreMedio(m)}
            </button>
          ))}
        </div>
      ) : null}
    </li>
  );
}
