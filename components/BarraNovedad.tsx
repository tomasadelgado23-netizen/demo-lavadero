import type { Novedad, Persona } from "./Demo";

/**
 * La confirmación de lo último que se hizo, abajo. Con `persona`, salió un
 * WhatsApp y ofrece ir a verlo; con `deshacer`, se puede volver atrás (S11).
 */
export function BarraNovedad(props: { novedad: Novedad | null; verNovedad: (p: Persona) => void; deshacer: () => void }) {
  const { novedad, verNovedad, deshacer } = props;
  return (
    <div role="status">
      {novedad ? (
        <div key={novedad.texto} className="llega flex min-h-14 items-center gap-3 border-t border-borde bg-hundido px-4 py-1.5 lg:px-8">
          <span className="flex-1">
            {novedad.texto}
            {/* La simulación se dice: en la demo no sale ningún mensaje solo (S9). */}
            {novedad.persona ? (
              <span className="text-tinta-tenue">
                {" "}En la demo no sale solo por WhatsApp: lo mandás desde {novedad.persona === "dueno" ? "Finanzas" : "la conversación"}.
              </span>
            ) : null}
          </span>
          {novedad.persona ? (
            <button type="button" onClick={() => verNovedad(novedad.persona!)} className="min-h-11 px-2 text-ambar-texto">
              {novedad.persona === "dueno" ? "Ver en Finanzas" : "Ver conversación"}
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
