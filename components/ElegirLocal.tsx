import { pendientesDe } from "@/lib/consultas";
import { LOCALES, nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { IconoFlecha } from "./Iconos";

/** Al entrar el dueño (S32, S10): dice en qué local está y todo lo que ve es de ese local. El encargado no elige: entra al suyo. */
export function ElegirLocal(props: { estado: Estado; elegir: (l: LocalId) => void; salir: () => void; saliendo?: boolean }) {
  const { estado, elegir, salir, saliendo } = props;

  return (
    <main className="barra-con-mouse flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 py-8 sm:justify-center sm:py-10">
      <section aria-labelledby="elegir-local" className="grid w-full max-w-[26rem] gap-6">
        <h1 id="elegir-local" className="titulo-pantalla">¿En qué local estás?</h1>
        <ul className="grid gap-2">
          {LOCALES.map((l) => {
            // Los autos activos sin cobrar (QA 23/12, S4).
            const pendientes = pendientesDe(estado, l);
            return (
              <li key={l}>
                <button type="button" onClick={() => elegir(l)} className="flex min-h-16 w-full items-center gap-3 rounded-xl bg-superficie px-4 text-left transition-colors hover:bg-hundido">
                  <span className="min-w-0 flex-1 text-lg font-medium wrap-anywhere">{nombreLocal(estado, l)}</span>
                  {pendientes > 0 ? <span title="Autos sin cobrar" className="shrink-0 text-tinta-suave tabular-nums">{pendientes === 1 ? "1 auto" : `${pendientes} autos`}</span> : null}
                  <IconoFlecha />
                </button>
              </li>
            );
          })}
        </ul>
        <button type="button" onClick={salir} disabled={saliendo} className="boton boton-quieto justify-self-center">
          {saliendo ? "Saliendo…" : "Salir"}
        </button>
      </section>
    </main>
  );
}
