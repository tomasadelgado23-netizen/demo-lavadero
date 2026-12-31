import { useEffect, useId, useRef } from "react";
import { toques } from "@/lib/toques";
import { FlechasDeBajar } from "./FlechasDeBajar";
import { IconoCerrar } from "./Iconos";
import { useOcupado } from "./usarOcupado";

/**
 * La hoja al costado (en el celular, a pantalla completa): cargar un auto, un
 * gasto, el detalle de un auto. Es un `dialog` modal: lo de atrás no se toca, el
 * foco queda adentro y Esc lo cierra. Cerrar no borra lo escrito: el borrador
 * vive más arriba. `primerCampo` es adonde va el cursor al abrir. `ancha`: la de
 * cargar un auto, que muestra todo junto (cola-y-carga, S3).
 */
export function HojaCarga(props: {
  abierta: boolean;
  cerrar: () => void;
  primerCampo: string;
  titulo?: React.ReactNode;
  cerrarTexto?: string;
  ancha?: boolean;
  children: React.ReactNode;
}) {
  const { abierta, cerrar, primerCampo, titulo = "Cargar vehículo", cerrarTexto = "Cerrar; lo escrito queda", ancha = false, children } = props;
  useOcupado("hoja", abierta);
  const idTitulo = useId();
  const hoja = useRef<HTMLDialogElement>(null);
  // Al cerrar, el foco vuelve al botón que la abrió.
  const origen = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const d = hoja.current;
    if (!d) return;
    if (abierta && !d.open) {
      origen.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      d.showModal();
      // La abra quien la abra: el segundo toque no elige lo que quedó debajo del dedo. Mismo reloj que `ev.timeStamp`.
      toques.abrir(performance.now());
      d.querySelector<HTMLElement>(primerCampo)?.focus();
    } else if (!abierta && d.open) {
      d.close();
    }
    // `primerCampo` vale al abrir: después el encargado ya se mueve solo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierta]);

  const alCerrar = (ev: Pick<React.SyntheticEvent, "timeStamp">) => {
    // Se cierre como se cierre, el segundo toque no le cae a lo de atrás (QA total, S3).
    toques.abrir(ev.timeStamp);
    cerrar();
    // Si el auto cambió de columna, el botón que la abrió ya no está (o era de un menú): el foco va al contenido.
    origen.current?.focus();
    if (document.activeElement !== origen.current) document.querySelector<HTMLElement>("main")?.focus();
  };

  return (
    <dialog
      ref={hoja}
      aria-labelledby={idTitulo}
      onClose={alCerrar}
      // Tocar afuera de la hoja (el velo) también la cierra.
      onClick={(e) => e.target === e.currentTarget && hoja.current?.close()}
      className={`fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-none flex-col bg-superficie p-0 text-tinta open:flex backdrop:bg-black/60 ${ancha ? "lg:w-[58.75rem]" : "lg:w-[30rem]"}`}
    >
      <header className="flex min-h-14 shrink-0 items-center gap-3 pt-2 pr-3 pl-7 max-lg:pl-4">
        <h2 id={idTitulo} className="text-[1.375rem]">{titulo}</h2>
        <button
          type="button"
          onClick={() => hoja.current?.close()}
          aria-label={cerrarTexto}
          className="ml-auto grid size-11 shrink-0 place-items-center rounded-[10px] text-tinta-suave hover:bg-hundido hover:text-tinta"
        >
          <IconoCerrar />
        </button>
      </header>
      {abierta ? children : null}
      {abierta ? <FlechasDeBajar /> : null}
    </dialog>
  );
}
