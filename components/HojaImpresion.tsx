import { createPortal } from "react-dom";
import { pesos } from "@/lib/formato";
import { hojaDeCaja, type HojaDeCaja } from "@/lib/imprimir-caja";
import { autos } from "@/lib/mensajes/comun";
import type { Estado, LocalId } from "@/lib/tipos";

const FILA = "flex justify-between gap-4 border-b border-black/20 py-1 break-inside-avoid";
/** Una fila de las hojas para imprimir (Caja y Finanzas). */
export const Linea = ({ texto, monto, detalle, sub = false, fuerte = false }: { texto: string; monto: string; detalle?: string; sub?: boolean; fuerte?: boolean }) => (
  <div className={`${FILA} ${sub ? "pl-5 text-sm" : ""} ${fuerte ? "font-semibold" : ""}`}>
    <dt>
      {texto}
      {detalle ? <span className="block text-sm font-normal">{detalle}</span> : null}
    </dt>
    <dd className="font-mono tabular-nums">{monto}</dd>
  </div>
);
/** Lo que todavía no se contó queda en blanco, para escribirlo a mano. */
const EN_BLANCO = "______________";

/**
 * La hoja diaria de la caja para archivar (S9). En la pantalla no se ve: va al
 * final del `body` y la hoja de estilos de impresión (`app/globals.css`) deja
 * solo esto al imprimir.
 */
export function HojaImpresion({ estado, local }: { estado: Estado; local: LocalId }) {
  if (typeof document === "undefined") return null;
  return createPortal(<ContenidoCaja hoja={hojaDeCaja(estado, local)} />, document.body);
}

export function ContenidoCaja({ hoja: h }: { hoja: HojaDeCaja }) {
  return (
    <article className="hoja-impresion">
      <header className="mb-4 border-b-2 border-black pb-2">
        <h1 className="text-2xl font-bold">{h.negocio}</h1>
        <p>
          Caja de {h.local} · {h.fecha} · impreso a las {h.hora}
        </p>
      </header>
      <dl className="mb-4">
        <Linea texto="Autos lavados" monto={String(h.autos)} />
      </dl>
      <h2 className="mb-1 font-semibold">Ingresos por medio</h2>
      <dl className="mb-4">
        {h.ingresos.map((m) => (
          <div key={m.id}>
            <Linea texto={m.nombre} monto={pesos(m.monto)} />
            {m.cuentas.map((c) => <Linea key={c.cuenta} texto={c.cuenta} monto={pesos(c.monto)} sub />)}
          </div>
        ))}
        <Linea texto="Total cobrado" monto={pesos(h.cobrado)} fuerte />
        <Linea texto={`Falta cobrar (${autos(h.faltaCobrar.autos)})`} monto={pesos(h.faltaCobrar.total)} />
      </dl>
      <h2 className="mb-1 font-semibold">Gastos y sueldos</h2>
      <dl className="mb-4">
        <Linea texto="Gastos del día" monto={pesos(h.gastosDelDia)} />
        <Linea texto="Costos fijos" monto={pesos(h.costosFijos)} />
        <Linea texto="Sueldos" monto={pesos(h.sueldos)} />
      </dl>
      <h2 className="mb-1 font-semibold">Efectivo</h2>
      <dl className="mb-4">
        <Linea texto="Esperado en caja" monto={pesos(h.esperado)} />
        <Linea texto="Contado" monto={h.contado === null ? EN_BLANCO : pesos(h.contado)} />
        <Linea texto="Diferencia" monto={h.diferencia === null ? EN_BLANCO : pesos(h.diferencia)} fuerte />
      </dl>
      {h.nota ? <p className="mb-4">Nota: {h.nota}</p> : null}
      <footer className="mt-16 grid grid-cols-2 gap-10">
        <p className="border-t border-black pt-1 text-sm">Firma</p>
        <p className="border-t border-black pt-1 text-sm">Aclaración</p>
      </footer>
    </article>
  );
}
