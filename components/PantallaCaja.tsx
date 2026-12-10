import { cierreDelDia, type CierreLocal } from "@/lib/consultas";
import { hora, pesos } from "@/lib/formato";
import { MEDIOS, MEDIOS_EN_ORDEN, nombreLocal } from "@/lib/negocio";
import type { Estado } from "@/lib/tipos";
import type { Hacer } from "./Demo";
import { FormularioGasto } from "./FormularioGasto";
import { PorCobrar } from "./PorCobrar";

type Columna = Omit<CierreLocal, "local">;
type Fila = { texto: string; valor: (c: Columna) => number; fuerte?: boolean; resta?: boolean };

const FILAS: Fila[] = [
  ...MEDIOS_EN_ORDEN.map((m): Fila => ({ texto: MEDIOS[m].nombre, valor: (c) => c.porMedio[m] })),
  { texto: "Cobrado", valor: (c) => c.cobrado, fuerte: true },
  { texto: "Gastos", valor: (c) => c.gastos, resta: true },
  { texto: "Efectivo en caja", valor: (c) => c.enCaja, fuerte: true },
  { texto: "Por cobrar", valor: (c) => c.porCobrar },
];

/** La caja del día: todo calculado desde los cobros y los gastos cargados. */
export function PantallaCaja({ estado, hacer }: { estado: Estado; hacer: Hacer }) {
  const cierre = cierreDelDia(estado);
  const columnas: { titulo: string; datos: Columna }[] = [
    ...cierre.locales.map((l) => ({ titulo: nombreLocal(l.local), datos: l })),
    { titulo: "Juntos", datos: cierre },
  ];

  return (
    <div className="mx-auto grid max-w-5xl gap-x-8 gap-y-8 xl:grid-cols-[22rem_minmax(0,1fr)]">
      {/* En el celular, primero la plata; en escritorio, el formulario a la izquierda. */}
      <div className="order-last xl:order-first">
        <FormularioGasto estado={estado} hacer={hacer} />
      </div>
      <div className="space-y-8 bajita:space-y-5">
        <section aria-labelledby="cierre">
          <h2 id="cierre" className="font-cartel text-2xl font-bold">Caja de hoy</h2>
          <p className="mt-1 text-tinta-suave">Hasta las {hora(estado.ahora)}. Los gastos se pagan del efectivo.</p>
          <table className="mt-3 w-full border-y border-borde text-sm tabular-nums sm:text-base">
            <thead>
              <tr className="border-b border-borde">
                <th scope="col" className="py-2 text-left font-semibold"><span className="sr-only">Concepto</span></th>
                {columnas.map((c) => (
                  <th key={c.titulo} scope="col" className="py-2 pl-2 text-right font-semibold">{c.titulo}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {FILAS.map((f) => (
                <tr key={f.texto} className={f.fuerte ? "border-t border-borde bg-gamuza-suave font-bold" : ""}>
                  <th scope="row" className="py-1.5 pl-1 text-left font-medium">{f.texto}</th>
                  {columnas.map((c) => (
                    <td key={c.titulo} className="py-1.5 pl-2 text-right whitespace-nowrap">
                      {f.resta && f.valor(c.datos) > 0 ? "−" : ""}
                      {pesos(f.valor(c.datos))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <PorCobrar estado={estado} hacer={hacer} />
      </div>
    </div>
  );
}
