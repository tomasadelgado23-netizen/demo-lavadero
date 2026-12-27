import { useState } from "react";
import { SIN_CUENTA } from "@/lib/cuentas";
import { finanzas, gananciaPorDia, type LocalOAmbos, type Periodo } from "@/lib/finanzas";
import { diaCorto, pesos } from "@/lib/formato";
import { CATEGORIAS, CATEGORIAS_EN_ORDEN, LOCALES, nombreLocal, nombreMedio } from "@/lib/negocio";
import { resumenEnNumeros } from "@/lib/resumen-21";
import { enlaceParaElegir } from "@/lib/telefono";
import type { Estado, LocalId } from "@/lib/tipos";
import { ListaMontos, type FilaMonto } from "./FinanzasSecciones";
import { GraficoGanancia } from "./GraficoGanancia";
import { Opciones } from "./Opciones";

const localesYAmbos = (estado: Estado): { valor: LocalOAmbos; texto: string }[] => [
  { valor: "ambos", texto: "Los dos locales" },
  ...LOCALES.map((l) => ({ valor: l, texto: nombreLocal(estado, l) })),
];
const PERIODOS: { valor: Periodo; texto: string }[] = [
  { valor: "hoy", texto: "Hoy" },
  { valor: "semana", texto: "Semana" },
  { valor: "mes", texto: "Mes" },
];

/** Lo que gana el lavadero (S12): la ganancia, su evolución por día y de dónde sale, por local y por período. */
export function PantallaFinanzas(props: { estado: Estado; local: LocalId; verClientes?: () => void }) {
  const { estado, local: delLocal } = props;
  // «Los dos locales» solo está acá (S32); arranca en el local en el que se trabaja.
  const [local, setLocal] = useState<LocalOAmbos>(delLocal);
  const [periodo, setPeriodo] = useState<Periodo>("semana");
  const f = finanzas(estado, local, periodo);

  // La transferencia, por cuenta (S7): las cuentas suman lo mismo que el medio.
  const ingresos: FilaMonto[] = f.porMedio
    .flatMap((m): FilaMonto[] =>
      m.id === "transferencia"
        ? f.porCuenta.map((c) => ({ clave: `cuenta-${c.cuenta}`, texto: c.cuenta === SIN_CUENTA ? `${m.nombre} sin cuenta` : `${m.nombre} a ${c.cuenta}`, monto: c.monto }))
        : [{ clave: m.id, texto: m.nombre, monto: m.monto }],
    )
    .filter((x) => x.monto > 0);
  // Los de los dos locales van de a uno: no son de ninguna caja (S33).
  const gastos: FilaMonto[] = [
    ...CATEGORIAS_EN_ORDEN.filter((c) => f.porCategoria[c] > 0).map((c) => ({ clave: c, texto: CATEGORIAS[c].nombre, monto: f.porCategoria[c] })),
    ...f.conjuntos.gastos.map((g) => ({
      clave: g.id,
      texto: `${g.concepto}, de los dos locales`,
      monto: g.monto,
      detalle: `${diaCorto(g.hora)}, ${CATEGORIAS[g.categoria].nombre}, ${nombreMedio(g.medio)}. No sale de ninguna caja.`,
    })),
  ];

  return (
    <div className="arranque max-w-5xl">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <h2 className="titulo-pantalla mr-auto">Finanzas</h2>
        <Opciones nombre="finanzas-local" rotulo="Local" opciones={localesYAmbos(estado)} valor={local} alCambiar={setLocal} />
        <Opciones nombre="finanzas-periodo" rotulo="Período" opciones={PERIODOS} valor={periodo} alCambiar={setPeriodo} />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-tinta-suave" title="Ingresos menos los gastos cargados. No descuenta sueldos ni alquiler.">Ganancia</p>
          <p className={`text-[2.5rem] leading-tight font-semibold tracking-tight tabular-nums lg:text-[3.25rem] ${f.ganancia < 0 ? "text-error" : ""}`}>{pesos(f.ganancia)}</p>
          {f.porCobrar > 0 ? (
            <p className="text-tinta-suave tabular-nums" title="Todo lo que se debe hoy, de cualquier día. No está en los ingresos.">Falta cobrar {pesos(f.porCobrar)}</p>
          ) : null}
        </div>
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

      {periodo === "hoy" ? null : (
        <div className="mt-5">
          <GraficoGanancia serie={gananciaPorDia(estado, local, periodo)} />
        </div>
      )}

      <div className="mt-6 grid gap-x-14 gap-y-6 md:grid-cols-2">
        <ListaMontos titulo="Ingresos" total={f.ingresos} detalle={f.autos === 1 ? "1 auto cobrado" : `${f.autos} autos cobrados`} filas={ingresos} />
        <ListaMontos titulo="Gastos" total={f.gastos} detalle={`Del día ${pesos(f.porTipo.diario)}, costos fijos ${pesos(f.porTipo.fijo)}`} filas={gastos} />
      </div>
    </div>
  );
}
