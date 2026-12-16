import { useEffect, useRef } from "react";
import { nombreLocal } from "@/lib/negocio";
import type { LocalId } from "@/lib/tipos";

/**
 * «Entra un auto», en una hoja al costado (en el celular, a pantalla completa).
 * Es un `dialog` modal: lo de atrás no se toca, el foco queda adentro y Esc lo
 * cierra. Cerrar no borra lo escrito: el borrador vive en el Mostrador.
 * `primerCampo` es adonde va el cursor al abrir. Con `titulo` y `cerrarTexto`,
 * la misma hoja sirve para otra carga (en Caja, el gasto: S23).
 */
export function HojaCarga(props: {
  abierta: boolean;
  cerrar: () => void;
  local: LocalId;
  primerCampo: string;
  titulo?: React.ReactNode;
  cerrarTexto?: string;
  children: React.ReactNode;
}) {
  const { abierta, cerrar, local, primerCampo, children } = props;
  const { titulo, cerrarTexto = "Cerrar; lo escrito queda" } = props;
  const hoja = useRef<HTMLDialogElement>(null);
  // Al cerrar, el foco vuelve al botón que la abrió.
  const origen = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const d = hoja.current;
    if (!d) return;
    if (abierta && !d.open) {
      origen.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      d.showModal();
      d.querySelector<HTMLElement>(primerCampo)?.focus();
    } else if (!abierta && d.open) {
      d.close();
    }
    // `primerCampo` vale al abrir: después el encargado ya se mueve solo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierta]);

  const alCerrar = () => {
    cerrar();
    origen.current?.focus();
  };

  return (
    <dialog
      ref={hoja}
      aria-labelledby="titulo-entra"
      onClose={alCerrar}
      // Tocar afuera de la hoja (el velo) también la cierra.
      onClick={(e) => e.target === e.currentTarget && hoja.current?.close()}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-none flex-col bg-superficie p-0 text-tinta open:flex backdrop:bg-lateral/60 lg:w-[30.75rem] lg:shadow-[-1px_0_0_var(--borde-fuerte)]"
    >
      <header className="flex min-h-14 shrink-0 items-center gap-3 border-b border-borde py-2 pr-3 pl-5 max-lg:pl-4">
        <h2 id="titulo-entra" className="text-xl">
          {titulo ?? (
            <>
              Entra un auto <span className="font-medium text-tinta-tenue">a {nombreLocal(local)}</span>
            </>
          )}
        </h2>
        <button
          type="button"
          onClick={() => hoja.current?.close()}
          aria-label={cerrarTexto}
          className="ml-auto flex size-11 items-center justify-center rounded-lg bg-hundido shadow-[inset_0_0_0_1px_var(--borde-fuerte)] hover:bg-hundido-hover lg:size-10"
        >
          <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </header>
      {abierta ? children : null}
    </dialog>
  );
}
