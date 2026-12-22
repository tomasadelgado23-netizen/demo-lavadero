import { finanzas, type Finanzas, type Periodo } from "@/lib/finanzas";
import { diaCorto, pesos } from "@/lib/formato";
import { CATEGORIAS, LOCALES, nombreLocal, nombreMedio } from "@/lib/negocio";
import type { Estado } from "@/lib/tipos";

export const TARJETA = "rounded-2xl bg-superficie px-5 py-4 ring-1 ring-borde ring-inset sm:px-6 sm:py-5 bajita:py-4";

/**
 * El apartado de los gastos de los dos locales (S33): no se reparten, no salen de
 * ninguna caja y no están en las finanzas de cada local. Solo en «Los dos».
 */
export function GastosConjuntos({ f }: { f: Finanzas }) {
  const { gastos, total } = f.conjuntos;
  return (
    <section aria-labelledby="gastos-conjuntos" className={TARJETA}>
      <h3 id="gastos-conjuntos" className="font-medium">Gastos conjuntos</h3>
      <p className="mt-1 text-sm text-tinta-suave">
        De los dos locales: no se reparten ni salen de la caja de ninguno. Ya están sumados en los gastos de arriba.
      </p>
      <dl className="mt-2 divide-y divide-borde border-y border-borde">
        {gastos.length === 0 ? <p className="py-2.5 text-tinta-suave">Nada en este período.</p> : null}
        {gastos.map((g) => (
          <div key={g.id} className="flex justify-between gap-3 py-2.5">
            <dt className="min-w-0">
              <span className="block truncate">{g.concepto}</span>
              <span className="block text-sm text-tinta-suave tabular-nums">
                {[diaCorto(g.hora), CATEGORIAS[g.categoria].nombre, nombreMedio(g.medio)].join(" · ")}
              </span>
            </dt>
            <dd className="shrink-0 font-mono tabular-nums">{pesos(g.monto)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-3 py-2.5 font-medium">
          <dt>Total</dt>
          <dd className="font-mono tabular-nums">{pesos(total)}</dd>
        </div>
      </dl>
    </section>
  );
}

/** Los dos locales lado a lado: cuál gana más. */
export function PorLocal({ estado, periodo }: { estado: Estado; periodo: Periodo }) {
  return (
    <section aria-labelledby="por-local">
      <h3 id="por-local" className="font-medium">Por local</h3>
      <table className="mt-2 w-full border-y border-borde text-left text-sm sm:text-base [&_td]:pl-2">
        <thead className="text-sm text-tinta-suave">
          <tr>
            <th className="py-2 font-normal">Local</th>
            <th className="py-2 text-right font-normal">Ingresos</th>
            <th className="py-2 text-right font-normal">Gastos</th>
            <th className="py-2 text-right font-normal">Ganancia</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-borde border-t border-borde font-mono tabular-nums">
          {LOCALES.map((l) => {
            const f = finanzas(estado, l, periodo);
            return (
              <tr key={l}>
                <th scope="row" className="py-2.5 font-sans font-normal">{nombreLocal(estado, l)}</th>
                <td className="py-2.5 text-right">{pesos(f.ingresos)}</td>
                <td className="py-2.5 text-right">{pesos(f.gastos)}</td>
                <td className={`py-2.5 text-right font-medium ${f.ganancia < 0 ? "text-error" : ""}`}>{pesos(f.ganancia)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
