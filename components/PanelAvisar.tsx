import { useEffect, useRef, type MouseEvent } from "react";

/**
 * La pregunta de «Listo» (reunión 16/12, S2): avisar o no al cliente por
 * WhatsApp. La usan Lavando/Secado y Detailing.
 */
export function PanelAvisar({ patente, avisar, sinAvisar }: { patente: string; avisar: (ev: MouseEvent) => void; sinAvisar: (ev: MouseEvent) => void }) {
  const panel = useRef<HTMLDivElement>(null);
  // Abajo de un carril largo o en el celular, la pregunta quedaría tapada: se acerca sola (como «Cobrar»).
  // Solo al abrirse: si se moviera en cada cambio de la tarjeta, la vista volvería acá.
  useEffect(() => {
    panel.current?.scrollIntoView({ block: "nearest" });
  }, []);

  return (
    <div
      ref={panel}
      role="group"
      aria-label="Avisar al cliente"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[10px] bg-hundido px-3 py-2.5 max-lg:scroll-mb-20"
    >
      <p className="flex-[1_1_100%] text-sm font-medium">
        ¿Le avisamos por WhatsApp al cliente del <span className="font-cartel text-base tracking-wide">{patente}</span>?
      </p>
      {/* El que tocó «Listo» sigue con el aviso; si el cliente espera en el local, no hace falta. */}
      <button type="button" autoFocus onClick={avisar} className="boton boton-principal min-h-10 px-4 whitespace-nowrap">
        Listo y avisar
      </button>
      <button type="button" onClick={sinAvisar} className="boton boton-secundario min-h-10 px-4 whitespace-nowrap">
        Listo sin avisar
      </button>
    </div>
  );
}
