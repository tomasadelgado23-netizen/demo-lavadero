import { useState } from "react";
import { cierreDelDia, gastosDeHoy, sinCobrar, type CierreLocal } from "@/lib/consultas";
import { pesos } from "@/lib/formato";
import { nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { Arqueo } from "./Arqueo";
import { CierreDelDia, CobradoPorMedio } from "./CierreDelDia";
import type { Hacer } from "./Demo";
import { FormularioGasto } from "./FormularioGasto";
import { Pestanas } from "./Pestanas";
import { PorCobrar } from "./PorCobrar";

type Pestana = "resumen" | "cobrar" | "gastos" | "contar";

/**
 * La caja del local en cuatro pestañas: lo que mira el dueño (Resumen) separado
 * de lo que toca el encargado (cobrar, gastos, contar). Cada una ocupa el ancho
 * entero. Los dos locales juntos están en Finanzas.
 */
export function PantallaCaja({ estado, local, hacer }: { estado: Estado; local: LocalId; hacer: Hacer }) {
  const [pestana, setPestana] = useState<Pestana>("resumen");
  const caja = cajaDe(estado, local);
  // El contador dice lo que falta hacer; en Gastos, cuántos hay cargados hoy.
  const pestanas: { id: Pestana; texto: string; cuenta?: number }[] = [
    { id: "resumen", texto: "Resumen" },
    { id: "cobrar", texto: "Por cobrar", cuenta: sinCobrar(estado, local).length },
    { id: "gastos", texto: "Gastos", cuenta: gastosDeHoy(estado, local).length },
    { id: "contar", texto: "Contar la caja", cuenta: !caja.arqueo || caja.arqueo.cambioDespues ? 1 : 0 },
  ];

  return (
    <div className="mx-auto max-w-4xl">
      <Pestanas rotulo="Caja" pestanas={pestanas} activa={pestana} alElegir={setPestana} />

      {pestana === "cobrar" ? (
        <PorCobrar estado={estado} local={local} hacer={hacer} />
      ) : pestana === "gastos" ? (
        <FormularioGasto estado={estado} local={local} hacer={hacer} />
      ) : pestana === "contar" ? (
        <Arqueo estado={estado} local={local} hacer={hacer} />
      ) : (
        <div className="flex flex-col gap-5">
          <CierreDelDia estado={estado} local={local} />
          <div className="grid gap-x-8 gap-y-5 lg:grid-cols-[minmax(0,1fr)_16rem]">
            <TablaCaja caja={caja} />
            <CobradoPorMedio estado={estado} local={local} />
          </div>
        </div>
      )}
    </div>
  );
}

/** La caja de hoy de un local: la misma cuenta que el reporte de las 21. */
export const cajaDe = (e: Estado, local: LocalId): CierreLocal =>
  cierreDelDia(e).locales.find((l) => l.local === local) ?? cierreDelDia(e).locales[0];

type Fila = { texto: string; valor: (c: CierreLocal) => number; fuerte?: boolean };

// Lo justo: el detalle por medio está al lado («Cobrado por medio») y los gastos en su pestaña.
const FILAS: Fila[] = [
  { texto: "Cobrado", valor: (c) => c.cobrado },
  { texto: "Efectivo en caja", valor: (c) => c.enCaja, fuerte: true },
  { texto: "Por cobrar", valor: (c) => c.porCobrar },
];

function TablaCaja({ caja }: { caja: CierreLocal }) {
  const locales = [caja];
  return (
    <section aria-labelledby="cierre">
      <h2 id="cierre" className="text-xl font-medium">Caja de {nombreLocal(caja.local)}</h2>
      <p className="mt-1 text-tinta-suave">En caja: efectivo cobrado menos gastos en efectivo</p>
      <table className="mt-3 w-full border-y border-borde">
        <thead>
          <tr className="border-b border-borde text-tinta-suave">
            <th scope="col" className="py-2 text-left font-normal"><span className="sr-only">Concepto</span></th>
            {locales.map((l) => (
              <th key={l.local} scope="col" className="py-2 pl-4 text-right font-normal">{nombreLocal(l.local)}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-borde">
          {FILAS.map((f) => (
            <tr key={f.texto} className={f.fuerte ? "font-medium" : "text-tinta-suave"}>
              <th scope="row" className="py-2.5 text-left font-[inherit]">{f.texto}</th>
              {locales.map((l) => (
                <td key={l.local} className={`py-2.5 pl-4 text-right font-mono whitespace-nowrap tabular-nums ${f.fuerte ? "text-tinta" : ""}`}>
                  {pesos(f.valor(l))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
