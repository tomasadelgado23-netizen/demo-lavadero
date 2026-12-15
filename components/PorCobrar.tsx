import { useRef, useState } from "react";
import { cobrar, deshacerCobro } from "@/lib/acciones";
import { cobradosHoy, sinCobrar } from "@/lib/consultas";
import { hora, pesos } from "@/lib/formato";
import { MEDIOS, nombreLocal, nombreMedio, nombreTrabajo } from "@/lib/negocio";
import type { Estado, LocalId, MedioId } from "@/lib/tipos";
import { Chapa } from "./Chapa";
import type { Hacer } from "./Demo";

/**
 * Después de un cobro, la fila se va y la de abajo sube al mismo lugar: un
 * doble toque cobraba también el auto siguiente. Por eso, un rato después de
 * cobrar, la lista no toma toques.
 */
const PAUSA_TRAS_COBRO = 700;

/** Los autos terminados que todavía no pagaron: un toque dice cómo pagó. */
export function PorCobrar({ estado, local, hacer }: { estado: Estado; local: LocalId; hacer: Hacer }) {
  const lista = sinCobrar(estado, local);
  const ultimoCobro = useRef(-Infinity);
  /** `cuando` es la hora del toque que da el navegador: no se lee el reloj durante el render. */
  const cobrarUno = (cuando: number, id: string, medio: MedioId, aviso: string) => {
    if (cuando - ultimoCobro.current < PAUSA_TRAS_COBRO) return;
    ultimoCobro.current = cuando;
    hacer((e) => cobrar(e, id, medio), { texto: aviso });
  };

  return (
    <div className="space-y-8">
      <section aria-labelledby="por-cobrar">
        <h2 id="por-cobrar" className="text-xl font-medium">
          Por cobrar <span className="text-tinta-suave">({lista.length})</span>
        </h2>
        <p className="mt-1 text-tinta-suave">Los autos terminados que no pagaron. Tocá cómo pagó.</p>
        {lista.length === 0 ? (
          <p className="mt-5 border-t-2 border-tinta pt-4 text-tinta-suave">Todo lo terminado hoy ya está cobrado.</p>
        ) : (
          <ul className="mt-5 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde">
            {lista.map((l) => {
              const patente = l.patente;
              return (
                <li key={l.id} className="py-4 bajita:py-3">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                    <Chapa patente={patente} />
                    <p className="min-w-0 flex-1 leading-snug">
                      <span className="block font-medium">
                        {pesos(l.importe)} · {nombreTrabajo(l.servicio, l.extras)}
                      </span>
                      <span className="text-tinta-suave tabular-nums">
                        {nombreLocal(l.local)} · listo {hora(l.listo ?? 0)}
                      </span>
                    </p>
                  </div>
                  <div role="group" aria-label={`Cómo pagó el ${patente}`} className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {MEDIOS.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={(ev) => cobrarUno(ev.timeStamp, l.id, m, `${patente}: ${pesos(l.importe)} cobrados, ${nombreMedio(m)}.`)}
                        className="boton boton-secundario whitespace-nowrap"
                      >
                        {nombreMedio(m)}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <Cobrados estado={estado} local={local} hacer={hacer} />
    </div>
  );
}

const VISIBLES = 5;

/** Lo último que se cobró hoy. Si se tocó el medio equivocado, «Deshacer» lo devuelve a «Por cobrar». */
function Cobrados({ estado, local, hacer }: { estado: Estado; local: LocalId; hacer: Hacer }) {
  const [todos, setTodos] = useState(false);
  const cobrados = cobradosHoy(estado, local);
  if (cobrados.length === 0) return null;
  const visibles = todos ? cobrados : cobrados.slice(0, VISIBLES);

  return (
    <section aria-labelledby="cobrados-hoy">
      <h2 id="cobrados-hoy" className="text-xl font-medium">
        Cobrados hoy <span className="text-tinta-suave">({cobrados.length})</span>
      </h2>
      <p className="mt-1 text-tinta-suave">¿Tocaste el medio equivocado? Deshacé y volvé a cobrar.</p>
      <ul className="mt-3 divide-y divide-borde border-y border-borde">
        {visibles.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
            <span className="min-w-0 flex-1">
              <span className="font-medium font-cartel tracking-wide">{l.patente}</span>{" "}
              <span className="text-tinta-suave tabular-nums">
                · {nombreMedio(l.cobro?.medio ?? "efectivo")} · {nombreLocal(l.local)} · {hora(l.cobro?.hora ?? 0)}
              </span>
            </span>
            <span className="font-medium font-mono tabular-nums">{pesos(l.importe)}</span>
            <button
              type="button"
              onClick={() => hacer((e) => deshacerCobro(e, l.id), { texto: `${l.patente}: cobro deshecho, vuelve a Por cobrar.` })}
              className="min-h-11 rounded-[10px] px-3 font-medium underline-offset-4 hover:underline"
              aria-label={`Deshacer el cobro del ${l.patente}`}
            >
              Deshacer
            </button>
          </li>
        ))}
      </ul>
      {cobrados.length > VISIBLES ? (
        <button type="button" onClick={() => setTodos(!todos)} className="mt-2 min-h-11 font-medium text-tinta-suave underline-offset-4 hover:underline">
          {todos ? "Ver menos" : `Ver los ${cobrados.length}`}
        </button>
      ) : null}
    </section>
  );
}
