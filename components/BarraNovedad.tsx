import { toques } from "@/lib/toques";
import type { Novedad } from "./tipos-app";

/**
 * La confirmación de lo último que se hizo, abajo. Si hay un WhatsApp para
 * mandar, ofrece abrirlo con el texto escrito (S7: todavía no sale nada solo).
 * Con `deshacer`, se puede volver atrás.
 */
export function BarraNovedad(props: { novedad: Novedad | null; deshacer: () => void }) {
  const { novedad, deshacer } = props;
  return (
    <div role="status">
      {novedad ? (
        <div key={novedad.texto} className="llega flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 bg-hundido px-4 py-1.5 lg:px-8">
          <span className="min-w-0 flex-[1_1_16rem]">{novedad.texto}</span>
          {novedad.enlace ? (
            <a href={novedad.enlace} target="_blank" rel="noopener noreferrer" className="boton min-h-11 shrink-0 bg-hundido-hover">
              Abrir en WhatsApp
            </a>
          ) : null}
          {novedad.deshacer ? (
            <button type="button" onClick={(ev) => toques.vale(ev.timeStamp) && deshacer()} className="boton min-h-11 shrink-0 bg-hundido-hover">
              Deshacer
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
