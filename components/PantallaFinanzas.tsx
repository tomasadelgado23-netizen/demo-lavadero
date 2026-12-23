import { useState } from "react";
import { finanzas, type LocalOAmbos, type Periodo } from "@/lib/finanzas";
import { diaCorto, hora, pesos } from "@/lib/formato";
import { CATEGORIAS, CATEGORIAS_EN_ORDEN, LOCALES, nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { Opciones } from "./Opciones";
import { GastosConjuntos, PorLocal, TARJETA } from "./FinanzasSecciones";
import { ResumenDeLas21 } from "./ResumenDeLas21";

/** `sub`: va adentro de la fila de arriba (una cuenta de la transferencia). */
type Fila = [nombre: string, monto: number, sub?: boolean];
const CIFRA = "font-mono text-[1.5rem] leading-9 font-medium tabular-nums sm:text-[2rem] sm:leading-11";

const localesYAmbos = (estado: Estado): { valor: LocalOAmbos; texto: string }[] => [
  { valor: "ambos", texto: "Los dos" },
  ...LOCALES.map((l) => ({ valor: l, texto: nombreLocal(estado, l) })),
];
const PERIODOS: { valor: Periodo; texto: string }[] = [
  { valor: "hoy", texto: "Hoy" },
  { valor: "semana", texto: "Semana" },
  { valor: "mes", texto: "Mes" },
];

/** Lo que gana el lavadero: lo cobrado menos los gastos cargados, por local y por período. */
export function PantallaFinanzas(props: { estado: Estado; local: LocalId; verClientes: () => void }) {
  const { estado, local: delLocal, verClientes } = props;
  // «Los dos» solo está acá (S32); arranca en el local en el que se trabaja.
  const [local, setLocal] = useState<LocalOAmbos>(delLocal);
  const [periodo, setPeriodo] = useState<Periodo>("semana");
  const f = finanzas(estado, local, periodo);
  const desde = periodo === "hoy" ? "Hoy" : `Desde el ${diaCorto(f.desde)}`;
  const categorias = CATEGORIAS_EN_ORDEN.filter((c) => f.porCategoria[c] > 0);
  const filasGastos: Fila[] = [
    ...categorias.map((c): Fila => [CATEGORIAS[c].nombre, f.porCategoria[c]]),
    ...(f.conjuntos.total > 0 ? [["Gastos conjuntos", f.conjuntos.total] as Fila] : []),
  ];
  // La transferencia, desglosada por cuenta (S7).
  const filasMedios = f.porMedio
    .filter((m) => m.monto > 0)
    .flatMap((m): Fila[] => [[m.nombre, m.monto], ...(m.id === "transferencia" ? f.porCuenta.map((c): Fila => [c.cuenta, c.monto, true]) : [])]);
  const filasTipo: Fila[] = f.gastos > 0 ? [["Gastos del día", f.porTipo.diario], ["Costos fijos", f.porTipo.fijo]] : [];

  return (
    <div className="arranque max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="titulo-pantalla">Finanzas</h2>
          <p className="text-sm text-tinta-suave">
            {desde} hasta las <span className="font-mono tabular-nums">{hora(estado.ahora)}</span>
            {local === "ambos" ? ", los dos locales" : `, ${nombreLocal(estado, local)}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Opciones nombre="finanzas-local" rotulo="Local" opciones={localesYAmbos(estado)} valor={local} alCambiar={setLocal} />
          <Opciones nombre="finanzas-periodo" rotulo="Período" opciones={PERIODOS} valor={periodo} alCambiar={setPeriodo} />
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className={`${TARJETA} flex-[1.4_1_16rem]`}>
          <p className="text-sm text-tinta-suave">Ganancia</p>
          <p className={`${CIFRA} ${f.ganancia < 0 ? "text-error" : ""}`}>{pesos(f.ganancia)}</p>
          <p className="text-xs text-tinta-tenue">Después de los gastos cargados. No incluye sueldos ni alquiler.</p>
        </div>
        <div className={`${TARJETA} flex-[1_1_10rem]`}>
          <p className="text-sm text-tinta-suave">Ingresos</p>
          <p className={CIFRA}>{pesos(f.ingresos)}</p>
          <p className="text-xs text-tinta-tenue tabular-nums">
            {f.autos} autos cobrados{f.porCobrar > 0 ? `. Falta cobrar ${pesos(f.porCobrar)}` : ""}
          </p>
        </div>
        <div className={`${TARJETA} flex-[1_1_10rem]`}>
          <p className="text-sm text-tinta-suave">Gastos</p>
          <p className={CIFRA}>{pesos(f.gastos)}</p>
          <p className="text-xs text-tinta-tenue">
            En efectivo y por otros medios{f.conjuntos.total > 0 ? `. Con ${pesos(f.conjuntos.total)} de gastos conjuntos` : ""}
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Columna titulo="Ingresos por medio" total={f.ingresos} filas={filasMedios} />
        <div className="grid content-start gap-6">
          <Columna titulo="Gastos por tipo" total={f.gastos} filas={filasGastos} />
          <Columna titulo="Del día y costos fijos" total={f.gastos} filas={filasTipo} />
        </div>
      </div>

      {local === "ambos" ? <GastosConjuntos f={f} /> : null}
      {local === "ambos" ? <PorLocal estado={estado} periodo={periodo} /> : null}
      <ResumenDeLas21 estado={estado} verClientes={verClientes} />
    </div>
  );
}

function Columna({ titulo, total, filas }: { titulo: string; total: number; filas: Fila[] }) {
  return (
    <section aria-label={titulo}>
      <h3 className="font-medium">{titulo}</h3>
      <dl className="mt-2 divide-y divide-borde border-y border-borde">
        {filas.length === 0 ? <p className="py-2.5 text-tinta-suave">Nada en este período.</p> : null}
        {filas.map(([nombre, monto, sub]) => (
          <div key={`${sub ? "sub-" : ""}${nombre}`} className={`flex justify-between gap-3 ${sub ? "py-1.5 pl-4 text-sm" : "py-2.5"}`}>
            <dt className={sub ? "text-tinta-tenue" : "text-tinta-suave"}>{nombre}</dt>
            <dd className="font-mono tabular-nums">{pesos(monto)}</dd>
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
