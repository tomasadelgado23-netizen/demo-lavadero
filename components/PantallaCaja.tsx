import { cierreDelDia, type CierreLocal } from "@/lib/consultas";
import { pesos } from "@/lib/formato";
import { MEDIOS, MEDIOS_EN_ORDEN, nombreLocal } from "@/lib/negocio";
import type { Estado } from "@/lib/tipos";
import { Arqueo } from "./Arqueo";
import { CierreDelDia, CobradoPorMedio } from "./CierreDelDia";
import type { Hacer } from "./Demo";
import { GraficoHoras } from "./GraficoHoras";
import { FormularioGasto } from "./FormularioGasto";
import { PorCobrar } from "./PorCobrar";

type Columna = Omit<CierreLocal, "local" | "arqueo">;
type Fila = { texto: string; valor: (c: Columna) => number; fuerte?: boolean; resta?: boolean };

const FILAS: Fila[] = [
  ...MEDIOS_EN_ORDEN.map((m): Fila => ({ texto: MEDIOS[m].nombre, valor: (c) => c.porMedio[m] })),
  { texto: "Cobrado", valor: (c) => c.cobrado, fuerte: true },
  { texto: "Gastos en efectivo", valor: (c) => c.gastosEfectivo, resta: true },
  { texto: "Efectivo en caja", valor: (c) => c.enCaja, fuerte: true },
  { texto: "Gastos desde cuentas", valor: (c) => c.gastos - c.gastosEfectivo },
  { texto: "Por cobrar", valor: (c) => c.porCobrar },
];

/** La caja como cierre del día: primero lo que mira el dueño, después cobrar y gastos. */
export function PantallaCaja({ estado, hacer }: { estado: Estado; hacer: Hacer }) {
  const cierre = cierreDelDia(estado);
  const columnas: { titulo: string; datos: Columna }[] = [
    ...cierre.locales.map((l) => ({ titulo: nombreLocal(l.local), datos: l })),
    { titulo: "Juntos", datos: cierre },
  ];

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <CierreDelDia estado={estado} />
      {/* Lo que se toca (cobrar, contar, gastos) va antes que los gráficos, también en la computadora. */}
      <div className="order-last grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(15rem,1fr)]">
        <GraficoHoras estado={estado} />
        <CobradoPorMedio estado={estado} />
      </div>
      <div className="grid gap-x-8 gap-y-8 pt-3 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-8 bajita:space-y-5">
          <PorCobrar estado={estado} hacer={hacer} />
          <section aria-labelledby="cierre">
            <h2 id="cierre" className="text-xl font-medium">Caja por local</h2>
            <p className="mt-1 text-tinta-suave">Solo los gastos en efectivo salen de la caja</p>
            <table className="mt-3 w-full border-y border-borde text-sm sm:text-base">
              <thead>
                <tr className="border-b border-borde text-tinta-suave">
                  <th scope="col" className="py-2 text-left font-normal"><span className="sr-only">Concepto</span></th>
                  {columnas.map((c) => (
                    <th key={c.titulo} scope="col" className="py-2 pl-2 text-right font-normal">{c.titulo}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {FILAS.map((f) => (
                  <tr key={f.texto} className={f.fuerte ? "border-t border-borde font-medium" : "text-tinta-suave"}>
                    <th scope="row" className="py-1.5 text-left font-[inherit]">{f.texto}</th>
                    {columnas.map((c) => (
                      <td key={c.titulo} className={`py-1.5 pl-2 text-right font-mono whitespace-nowrap tabular-nums ${f.fuerte ? "text-tinta" : ""}`}>
                        {f.resta && f.valor(c.datos) > 0 ? "−" : ""}
                        {pesos(f.valor(c.datos))}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
        {/* En la computadora, contar la caja queda arriba a la derecha, a la vista. */}
        <div className="space-y-8 bajita:space-y-5">
          <Arqueo estado={estado} hacer={hacer} />
          <FormularioGasto estado={estado} hacer={hacer} />
        </div>
      </div>
    </div>
  );
}
