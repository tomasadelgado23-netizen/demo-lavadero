import type { Novedad } from "./Demo";

/**
 * La confirmación de lo último que se hizo, abajo. Si salió un WhatsApp, dice
 * que en la demo es simulado y, si se puede, ofrece abrirlo en el WhatsApp
 * propio (S22); el resumen del dueño se ve en Finanzas. Con `deshacer`, se puede volver atrás.
 */
export function BarraNovedad(props: { novedad: Novedad | null; verFinanzas: () => void; deshacer: () => void }) {
  const { novedad, verFinanzas, deshacer } = props;
  return (
    <div role="status">
      {novedad ? (
        <div key={novedad.texto} className="llega flex min-h-14 flex-wrap items-center gap-x-3 border-t border-borde bg-hundido px-4 py-1.5 lg:px-8">
          <span className="min-w-0 flex-[1_1_16rem]">
            {novedad.texto}
            {/* La simulación se dice: en la demo no sale ningún mensaje solo (S9). */}
            {novedad.persona ? <span className="text-tinta-tenue"> En la demo es simulado.</span> : null}
          </span>
          {novedad.enlace ? (
            <a href={novedad.enlace} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 shrink-0 items-center px-2 font-medium text-ambar-texto underline-offset-3 hover:underline">
              Abrir en WhatsApp
            </a>
          ) : null}
          {novedad.persona === "dueno" ? (
            <button type="button" onClick={verFinanzas} className="min-h-11 shrink-0 px-2 text-ambar-texto">
              Ver en Finanzas
            </button>
          ) : null}
          {novedad.deshacer ? (
            <button type="button" onClick={deshacer} className="min-h-11 shrink-0 rounded-lg px-3 font-medium underline underline-offset-3 hover:bg-hundido-hover">
              Deshacer
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
