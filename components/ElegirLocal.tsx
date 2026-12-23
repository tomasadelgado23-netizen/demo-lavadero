import { clientesDe, pendientesDe } from "@/lib/consultas";
import { LOCALES, TELEFONOS_LOCAL, nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { COLOR_LOCAL } from "./Lateral";

/** Al entrar el dueño (S32, S10): dice en qué local está y todo lo que ve es de ese local. El encargado no elige: entra al suyo. */
export function ElegirLocal(props: { estado: Estado; elegir: (l: LocalId) => void; salir: () => void; saliendo?: boolean }) {
  const { estado, elegir, salir, saliendo } = props;

  return (
    <main className="sin-barra flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 py-8 sm:justify-center sm:py-10">
      <section aria-labelledby="elegir-local" className="flex w-full max-w-[44rem] flex-col items-center gap-7">
        <p className="flex items-center gap-2.5 font-titulo text-[1.0625rem] font-semibold">
          <span aria-hidden className="flex size-5.5 items-center justify-center rounded-md bg-tinta">
            <span className="h-1 w-2.5 rounded-full bg-ambar" />
          </span>
          {estado.negocio}
        </p>
        <h1 id="elegir-local" className="text-center text-[1.75rem] leading-tight sm:text-[2rem]">
          ¿En qué local estás?
        </h1>
        <ul className="grid w-full gap-4 sm:grid-cols-2 sm:gap-5">
          {LOCALES.map((l) => {
            // Los autos activos sin cobrar (QA 23/12, S4): antes contaba los avisos de Notificaciones.
            const pendientes = pendientesDe(estado, l);
            const clientes = clientesDe(estado, l).length;
            return (
              <li key={l}>
                <button
                  type="button"
                  onClick={() => elegir(l)}
                  className="grid w-full gap-4 rounded-2xl bg-superficie p-6 text-left ring-1 ring-borde transition-[box-shadow,transform] duration-150 ease-(--ease-salida) ring-inset hover:ring-2 hover:ring-tinta active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
                >
                  <span className="flex items-center gap-2.5 font-titulo text-2xl font-semibold">
                    <span aria-hidden className="size-3 rounded-full" style={{ background: COLOR_LOCAL[l] }} />
                    {nombreLocal(estado, l)}
                  </span>
                  {/* Dentro de un botón no va un <dl>: los pares van en spans, y se leen «WhatsApp 351 555-0101, …». */}
                  <span className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                    <span className="text-tinta-tenue">WhatsApp</span>
                    <span className="font-mono tabular-nums">{TELEFONOS_LOCAL[l]}</span>
                    <span className="text-tinta-tenue">Pendientes</span>
                    <span className={`font-mono tabular-nums ${pendientes > 0 ? "text-ambar-texto" : ""}`}>{pendientes}</span>
                    <span className="text-tinta-tenue">Clientes</span>
                    <span className="font-mono tabular-nums">{clientes}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="text-center text-sm text-tinta-tenue">
          Se acuerda del último elegido.{" "}
          <button type="button" onClick={salir} disabled={saliendo} className="underline decoration-borde-fuerte underline-offset-4 hover:text-tinta">
            {saliendo ? "Saliendo…" : "Salir"}
          </button>
        </p>
      </section>
    </main>
  );
}
