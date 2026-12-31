import { useState } from "react";
import { finanzas, gananciaPorDia, type LocalOAmbos, type Periodo } from "@/lib/finanzas";
import { pesos } from "@/lib/formato";
import { filasDeGastos, filasDeIngresos, nombreDeLocales } from "@/lib/imprimir-finanzas";
import { LOCALES } from "@/lib/negocio";
import { resumenEnNumeros } from "@/lib/resumen-21";
import { enlaceParaElegir } from "@/lib/telefono";
import type { Estado, LocalId } from "@/lib/tipos";
import { ListaMontos } from "./FinanzasSecciones";
import { GraficoGanancia } from "./GraficoGanancia";
import { HojaFinanzas } from "./HojaFinanzas";
import { Opciones } from "./Opciones";

const localesYAmbos = (estado: Estado): { valor: LocalOAmbos; texto: string }[] =>
  (["ambos", ...LOCALES] as const).map((l) => ({ valor: l, texto: nombreDeLocales(estado, l) }));
const PERIODOS: { valor: Periodo; texto: string }[] = [
  { valor: "hoy", texto: "Hoy" },
  { valor: "semana", texto: "Semana" },
  { valor: "mes", texto: "Mes" },
];

/** Lo que gana el lavadero (S12): la ganancia, su evolución por día y de dónde sale, por local y por período. */
export function PantallaFinanzas(props: { estado: Estado; local: LocalId }) {
  const { estado, local: delLocal } = props;
  // «Los dos locales» solo está acá (S32); arranca en el local en el que se trabaja.
  const [local, setLocal] = useState<LocalOAmbos>(delLocal);
  const [periodo, setPeriodo] = useState<Periodo>("semana");
  const f = finanzas(estado, local, periodo);

  return (
    <div className="arranque mx-auto max-w-[90rem]">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <h1 className="titulo-pantalla mr-auto">Finanzas</h1>
        <Opciones nombre="finanzas-local" rotulo="Local" opciones={localesYAmbos(estado)} valor={local} alCambiar={setLocal} />
        <Opciones nombre="finanzas-periodo" rotulo="Período" opciones={PERIODOS} valor={periodo} alCambiar={setPeriodo} />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-tinta-suave" title="Ingresos menos los gastos y los sueldos cargados.">Ganancia</p>
          <p className={`text-[2.5rem] leading-tight font-semibold tracking-tight tabular-nums lg:text-[3.25rem] ${f.ganancia < 0 ? "text-error" : ""}`}>{pesos(f.ganancia)}</p>
          {f.porCobrar > 0 ? (
            <p className="text-tinta-suave tabular-nums" title="Todo lo que se debe hoy, de cualquier día. No está en los ingresos.">Falta cobrar {pesos(f.porCobrar)}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
          <button type="button" onClick={() => window.print()} title="Lo que estás viendo: este local y este período" className="boton px-3 whitespace-nowrap text-tinta-suave hover:bg-hundido hover:text-tinta max-sm:w-full">Imprimir finanzas</button>
          <a
            href={enlaceParaElegir(resumenEnNumeros(estado).texto)}
            target="_blank"
            rel="noopener noreferrer"
            title="El resumen de hoy, de los dos locales"
            className="boton boton-fuerte max-sm:w-full"
          >
            Mandar resumen por WhatsApp
          </a>
        </div>
      </div>
      <HojaFinanzas estado={estado} local={local} periodo={periodo} />

      {periodo === "hoy" ? null : (
        <div className="mt-5">
          <GraficoGanancia serie={gananciaPorDia(estado, local, periodo)} />
        </div>
      )}

      <div className="mt-6 grid gap-x-14 gap-y-6 md:grid-cols-2">
        <ListaMontos titulo="Ingresos" total={f.ingresos} detalle={f.autos === 1 ? "1 auto cobrado" : `${f.autos} autos cobrados`} filas={filasDeIngresos(f)} />
        <div className="grid content-start gap-6">
          <ListaMontos titulo="Gastos" total={f.gastos} detalle={`Del día ${pesos(f.porTipo.diario)}, costos fijos ${pesos(f.porTipo.fijo)}`} filas={filasDeGastos(f)} />
          <ListaMontos titulo="Sueldos" total={f.sueldos} filas={[]} />
        </div>
      </div>
    </div>
  );
}
