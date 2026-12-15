import type { MouseEvent } from "react";
import { MEDIOS, nombreMedio } from "@/lib/negocio";
import type { MedioId } from "@/lib/tipos";

/** Los cuatro medios, abiertos por «Cobrar»: un toque y queda cobrado. Con `angosto` (un carril del Mostrador), siempre de a dos por fila. */
export function MediosDePago(props: { id: string; patente: string; alCobrar: (ev: MouseEvent, medio: MedioId) => void; angosto?: boolean }) {
  const { id, patente, alCobrar, angosto = false } = props;
  return (
    <div id={id} role="group" aria-label={`Cómo pagó el ${patente}`} className={`grid grid-cols-2 gap-2 ${angosto ? "" : "sm:grid-cols-4"}`}>
      {MEDIOS.map((m) => (
        <button key={m} type="button" onClick={(ev) => alCobrar(ev, m)} className="boton boton-secundario whitespace-nowrap">
          {nombreMedio(m)}
        </button>
      ))}
    </div>
  );
}
