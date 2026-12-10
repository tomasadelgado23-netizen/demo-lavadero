import { useState } from "react";
import { cierreDelDia, gastosDeHoy, sinCobrar, type CierreLocal } from "@/lib/consultas";
import { pesos } from "@/lib/formato";
import { MEDIOS, MEDIOS_EN_ORDEN, nombreLocal } from "@/lib/negocio";
import type { Estado } from "@/lib/tipos";
import { Arqueo } from "./Arqueo";
import { CierreDelDia, CobradoPorMedio } from "./CierreDelDia";
import type { Hacer } from "./Demo";
import { FormularioGasto } from "./FormularioGasto";
import { Pestanas } from "./Pestanas";
import { PorCobrar } from "./PorCobrar";

type Pestana = "resumen" | "cobrar" | "gastos" | "contar";

/**
 * La caja en cuatro pestañas: lo que mira el dueño (Resumen) separado de lo que
 * toca el encargado (cobrar, gastos, contar). Cada una ocupa el ancho entero.
 */
export function PantallaCaja({ estado, hacer }: { estado: Estado; hacer: Hacer }) {
  const [pestana, setPestana] = useState<Pestana>("resumen");
  const cierre = cierreDelDia(estado);
  // El contador dice lo que falta hacer; en Gastos, cuántos hay cargados hoy.
  const pestanas: { id: Pestana; texto: string; cuenta?: number }[] = [
    { id: "resumen", texto: "Resumen" },
    { id: "cobrar", texto: "Por cobrar", cuenta: sinCobrar(estado).length },
    { id: "gastos", texto: "Gastos", cuenta: gastosDeHoy(estado).length },
    { id: "contar", texto: "Contar la caja", cuenta: cierre.locales.filter((l) => !l.arqueo || l.arqueo.cambioDespues).length },
  ];

  return (
    <div className="mx-auto max-w-4xl">
      <Pestanas rotulo="Caja" pestanas={pestanas} activa={pestana} alElegir={setPestana} />

      {pestana === "cobrar" ? (
        <PorCobrar estado={estado} hacer={hacer} />
      ) : pestana === "gastos" ? (
        <FormularioGasto estado={estado} hacer={hacer} />
      ) : pestana === "contar" ? (
        <Arqueo estado={estado} hacer={hacer} />
      ) : (
        <div className="flex flex-col gap-5">
          <CierreDelDia estado={estado} />
          <div className="grid gap-x-8 gap-y-5 lg:grid-cols-[minmax(0,1fr)_16rem]">
            <TablaCaja cierre={cierre} />
            <CobradoPorMedio estado={estado} />
          </div>
        </div>
      )}
    </div>
  );
}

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

function TablaCaja({ cierre }: { cierre: ReturnType<typeof cierreDelDia> }) {
  const columnas: { titulo: string; datos: Columna }[] = [
    ...cierre.locales.map((l) => ({ titulo: nombreLocal(l.local), datos: l })),
    { titulo: "Juntos", datos: cierre },
  ];
  return (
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
  );
}
