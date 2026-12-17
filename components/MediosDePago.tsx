import type { MouseEvent } from "react";
import { MEDIOS, nombreMedio } from "@/lib/negocio";
import type { MedioId } from "@/lib/tipos";

type Boton = { clave: string; medio: MedioId; cuenta?: string; texto: string; rotulo?: string };
export type AlCobrar = (ev: MouseEvent, medio: MedioId, cuenta?: string) => void;

/**
 * Los cuatro medios, abiertos por «Cobrar»: un toque y queda cobrado. Con
 * `cuentas`, la transferencia va en un botón por cuenta (S7), así queda dicho a
 * cuál entró. Con `angosto` (un carril del Mostrador), siempre de a dos por fila;
 * un nombre largo («Transf. Mercado Pago») baja de renglón en vez de cortarse.
 */
export function MediosDePago(props: { id: string; patente: string; alCobrar: AlCobrar; cuentas?: string[]; angosto?: boolean }) {
  const { id, patente, alCobrar, cuentas = [], angosto = false } = props;
  const botones = MEDIOS.flatMap((m): Boton[] =>
    m === "transferencia" && cuentas.length > 0
      ? cuentas.map((c) => ({ clave: `${m}-${c}`, medio: m, cuenta: c, texto: `Transf. ${c}`, rotulo: `Transferencia a ${c}` }))
      : [{ clave: m, medio: m, texto: nombreMedio(m) }],
  );
  return (
    <div id={id} role="group" aria-label={`Cómo pagó el ${patente}`} className={`grid grid-cols-2 gap-2 ${angosto ? "" : "sm:grid-cols-4"}`}>
      {botones.map((b) => (
        <button key={b.clave} type="button" onClick={(ev) => alCobrar(ev, b.medio, b.cuenta)} aria-label={b.rotulo} className="boton boton-secundario min-w-0 px-2 py-1.5 leading-tight">
          {b.texto}
        </button>
      ))}
    </div>
  );
}
