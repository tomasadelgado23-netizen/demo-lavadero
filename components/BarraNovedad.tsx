import { toques } from "@/lib/toques";
import type { Novedad } from "./tipos-app";

/**
 * Lo que no se guardó (QA 31/12, S3): queda hasta «Entendido», arriba de la
 * confirmación de lo último, sin taparla ni que la tape.
 */
export function AvisoSinGuardar({ textos, entendido }: { textos: string[]; entendido: () => void }) {
  return (
    <div role="alert" className="shrink-0">
      {textos.length === 0 ? null : (
        <div className="llega flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 border-b border-borde bg-hundido px-4 py-1.5 lg:px-8">
          <span className="min-w-0 flex-[1_1_16rem] wrap-anywhere">{textos[0]}</span>
          {/* De a uno: con varios, la barra no crece. */}
          {textos.length > 1 ? <span className="shrink-0 text-tinta-suave tabular-nums">1 de {textos.length}</span> : null}
          <button type="button" onClick={(ev) => toques.accion(ev.timeStamp) && entendido()} className="boton ml-auto min-h-11 shrink-0 bg-hundido-hover">
            Entendido
          </button>
        </div>
      )}
    </div>
  );
}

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
