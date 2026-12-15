import { useState } from "react";
import { cierreDelDia, gastosDeHoy, porCobrarDe, type CierreLocal } from "@/lib/consultas";
import { pesos } from "@/lib/formato";
import type { Estado, LocalId } from "@/lib/tipos";
import { Arqueo } from "./Arqueo";
import { CierreDelDia, CobradoPorMedio } from "./CierreDelDia";
import { CuentaDeLaCaja } from "./CuentaDeLaCaja";
import type { Hacer } from "./Demo";
import { FormularioGasto } from "./FormularioGasto";
import { Pestanas } from "./Pestanas";
import { PorCobrar } from "./PorCobrar";

type Pestana = "cobrar" | "resumen" | "gastos" | "contar";

/**
 * La caja del local en cuatro pestañas. «Por cobrar» va primero y es la que se
 * abre, porque se cobra todo el día (S5); el resto: lo que mira el dueño
 * (Resumen), los gastos y contar la caja. Los dos locales juntos están en Finanzas.
 */
export function PantallaCaja({ estado, local, hacer }: { estado: Estado; local: LocalId; hacer: Hacer }) {
  const [pestana, setPestana] = useState<Pestana>("cobrar");
  const caja = cajaDe(estado, local);
  const pendiente = porCobrarDe(estado, local);
  // El contador dice lo que falta hacer (y en Por cobrar, cuánto suma); en Gastos, cuántos hay cargados hoy.
  const pestanas: { id: Pestana; texto: string; cuenta?: number; detalle?: string }[] = [
    { id: "cobrar", texto: "Por cobrar", cuenta: pendiente.autos, detalle: pendiente.autos > 0 ? pesos(pendiente.total) : undefined },
    { id: "resumen", texto: "Resumen" },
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
            <CuentaDeLaCaja caja={caja} porCobrar={pendiente} />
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
