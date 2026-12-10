import { cobrar } from "@/lib/acciones";
import { sinCobrar } from "@/lib/consultas";
import { hora, pesos } from "@/lib/formato";
import { MEDIOS, MEDIOS_EN_ORDEN, nombreLocal, nombreTrabajo } from "@/lib/negocio";
import type { Estado } from "@/lib/tipos";
import { Chapa } from "./Chapa";
import type { Hacer } from "./Demo";

/** Los autos terminados que todavía no pagaron: un toque dice cómo pagó. */
export function PorCobrar({ estado, hacer }: { estado: Estado; hacer: Hacer }) {
  const lista = sinCobrar(estado);
  const clientes = new Map(estado.clientes.map((c) => [c.id, c]));

  return (
    <section aria-labelledby="por-cobrar">
      <h2 id="por-cobrar" className="font-cartel text-2xl font-bold">
        Por cobrar <span className="text-tinta-suave">({lista.length})</span>
      </h2>
      {lista.length === 0 ? (
        <p className="mt-2 text-tinta-suave">Todo lo terminado hoy ya está cobrado.</p>
      ) : (
        <ul className="mt-2 divide-y divide-borde border-y border-borde">
          {lista.map((l) => {
            const patente = clientes.get(l.clienteId)?.patente ?? "";
            return (
              <li key={l.id} className="py-3.5">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  <Chapa patente={patente} />
                  <p className="min-w-0 flex-1 leading-snug">
                    <span className="block font-semibold">
                      {pesos(l.importe)} · {nombreTrabajo(l.servicio, l.extras)}
                    </span>
                    <span className="text-tinta-suave tabular-nums">
                      {nombreLocal(l.local)} · listo {hora(l.listo ?? 0)}
                    </span>
                  </p>
                </div>
                <div role="group" aria-label={`Cómo pagó el ${patente}`} className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {MEDIOS_EN_ORDEN.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() =>
                        hacer((e) => cobrar(e, l.id, m), { texto: `${patente}: ${pesos(l.importe)} cobrados, ${MEDIOS[m].nombre}.` })
                      }
                      className={`boton whitespace-nowrap ${m === "efectivo" ? "boton-principal" : "boton-secundario"}`}
                    >
                      {MEDIOS[m].nombre}
                    </button>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
