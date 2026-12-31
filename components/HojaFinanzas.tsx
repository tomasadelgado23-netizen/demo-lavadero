import { createPortal } from "react-dom";
import type { LocalOAmbos, Periodo } from "@/lib/finanzas";
import { diaCorto, pesos } from "@/lib/formato";
import { hojaDeFinanzas, type FilaMonto, type HojaDeFinanzas } from "@/lib/imprimir-finanzas";
import { autos } from "@/lib/mensajes/comun";
import type { Estado } from "@/lib/tipos";
import { Linea } from "./HojaImpresion";

/** Finanzas en papel. Como la de Caja: en la pantalla no se ve, y al imprimir queda solo esto. */
export function HojaFinanzas({ estado, local, periodo }: { estado: Estado; local: LocalOAmbos; periodo: Periodo }) {
  if (typeof document === "undefined") return null;
  return createPortal(<ContenidoFinanzas hoja={hojaDeFinanzas(estado, local, periodo)} />, document.body);
}

const Filas = ({ filas }: { filas: FilaMonto[] }) =>
  filas.map((f) => <Linea key={f.clave} texto={f.texto} monto={pesos(f.monto)} detalle={f.detalle} />);

export function ContenidoFinanzas({ hoja: h }: { hoja: HojaDeFinanzas }) {
  return (
    <article className="hoja-impresion">
      <header className="mb-4 border-b-2 border-black pb-2">
        <h1 className="text-2xl font-bold">{h.negocio}</h1>
        <p>Finanzas de {h.local} · {h.fecha} · impreso a las {h.hora}</p>
      </header>
      <dl className="mb-4">
        <Linea texto="Ganancia" monto={pesos(h.ganancia)} fuerte />
        <Linea texto="Falta cobrar, no está en los ingresos" monto={pesos(h.porCobrar)} />
      </dl>
      <h2 className="mb-1 font-semibold">Ingresos, {autos(h.autos)}</h2>
      <dl className="mb-4">
        <Filas filas={h.filasIngresos} />
        <Linea texto="Total de ingresos" monto={pesos(h.ingresos)} fuerte />
      </dl>
      <h2 className="mb-1 font-semibold">Gastos y sueldos</h2>
      <dl className="mb-4">
        <Filas filas={h.filasGastos} />
        <Linea texto="Total de gastos" monto={pesos(h.gastos)} detalle={`Del día ${pesos(h.porTipo.diario)}, costos fijos ${pesos(h.porTipo.fijo)}`} fuerte />
        <Linea texto="Total de sueldos" monto={pesos(h.sueldos)} fuerte />
      </dl>
      {h.porDia.length > 0 ? (
        <>
          <h2 className="mb-1 font-semibold">Ganancia por día</h2>
          <dl>
            {h.porDia.map((d) => (
              <Linea key={d.dia} texto={diaCorto(d.dia)} monto={pesos(d.ganancia ?? 0)} />
            ))}
          </dl>
        </>
      ) : null}
    </article>
  );
}
