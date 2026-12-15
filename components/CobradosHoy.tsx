import { useState } from "react";
import { deshacerCobro } from "@/lib/acciones";
import { cobradosHoy } from "@/lib/consultas";
import { hora, pesos } from "@/lib/formato";
import { nombreLocal, nombreMedio } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import type { Hacer } from "./Demo";

const VISIBLES = 5;

/** Lo último que se cobró hoy. Si se tocó el medio equivocado, «Deshacer» lo devuelve a «Por cobrar». */
export function Cobrados({ estado, local, hacer }: { estado: Estado; local: LocalId; hacer: Hacer }) {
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
