import { pesos } from "@/lib/formato";
import { autos } from "@/lib/mensajes/comun";
import { nombreLocal } from "@/lib/negocio";
import type { NumerosLocal, ResumenEnNumeros } from "@/lib/resumen-21";
import type { Estado } from "@/lib/tipos";
import { COLOR_LOCAL } from "./Lateral";

const MONO = "font-mono tabular-nums";

const Punto = ({ l }: { l: NumerosLocal }) => (
  <span aria-hidden className="mr-2 inline-block size-2 rounded-full align-[1px]" style={{ background: COLOR_LOCAL[l.local] }} />
);

/** Cómo está la caja, como en el mensaje. Si algo está raro (falta, no contó), en rojo; el texto lo dice igual. */
const Caja = ({ l }: { l: NumerosLocal }) =>
  l.caja.length === 0 ? null : (
    <span className={`block font-sans text-sm ${l.detalle ? "text-error" : "text-tinta-suave"}`}>{l.caja.join(" · ")}</span>
  );

/** La vista «Números» del resumen de las 21: lo mismo que dice el mensaje, ordenado para leer de un vistazo. */
export function ResumenNumeros({ estado, n, verClientes }: { estado: Estado; n: ResumenEnNumeros; verClientes: () => void }) {
  return (
    <>
      <div className="grid gap-3 @2xl:grid-cols-[minmax(0,1fr)_auto] @2xl:items-end @2xl:gap-6">
        <div>
          <p className="text-sm text-tinta-suave">Total del día</p>
          <p className={`${MONO} text-[1.625rem] leading-[2.125rem] font-medium @2xl:text-[2rem] @2xl:leading-10`}>{pesos(n.total)}</p>
          <p className="text-sm text-tinta-suave">
            <span className={`${MONO} text-tinta`}>{autos(n.autos)}</span>
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-3 border-t border-borde py-2.5 @2xl:gap-8 @2xl:border-0 @2xl:py-0">
          {([["Cobrado", n.cobrado], ["Falta cobrar", n.porCobrar]] as const).map(([rotulo, monto]) => (
            <div key={rotulo} className="grid @2xl:justify-items-end">
              <dt className="text-sm text-tinta-suave">{rotulo}</dt>
              <dd className={`${MONO} text-[1.0625rem] leading-7 @2xl:text-xl`}>{pesos(monto)}</dd>
            </div>
          ))}
        </dl>
      </div>

      <table className="hidden w-full table-fixed border-y border-borde text-left @2xl:table">
        <caption className="sr-only">Por local, hoy</caption>
        <thead className="text-sm text-tinta-suave [&_th]:py-2 [&_th]:font-normal">
          <tr>
            <th scope="col" className="w-[26%]">Local</th>
            <th scope="col" className="text-right">Lavado</th>
            <th scope="col" className="text-right">Autos</th>
            <th scope="col" className="w-[26%] text-right">
              En caja <span className="text-[0.8125rem] text-tinta-tenue">· efectivo sin el fondo</span>
            </th>
          </tr>
        </thead>
        <tbody className={`divide-y divide-borde border-t border-borde ${MONO} [&_td]:py-2.5 [&_td]:pl-2 [&_td]:text-right`}>
          {n.locales.map((l) => (
            <tr key={l.local}>
              <th scope="row" className="py-2.5 font-sans font-normal"><Punto l={l} />{nombreLocal(estado, l.local)}</th>
              <td>{pesos(l.total)}</td>
              <td>{l.autos}</td>
              <td>{pesos(l.enCaja)}<Caja l={l} /></td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="border-t border-borde @2xl:hidden">
        {n.locales.map((l) => (
          <li key={l.local} className="grid gap-0.5 border-b border-borde py-2.5">
            <p className="flex justify-between gap-2"><span><Punto l={l} />{nombreLocal(estado, l.local)}</span><span className={`${MONO} font-medium`}>{pesos(l.total)}</span></p>
            <p className={`flex justify-between gap-2 text-[0.8125rem] text-tinta-suave ${MONO}`}>
              <span>{autos(l.autos)}</span>
              <span><span className="font-sans">Caja</span> {pesos(l.enCaja)}</span>
            </p>
            <Caja l={l} />
            {l.detalle ? <p className="text-[0.8125rem] text-tinta-suave">{l.detalle}</p> : null}
          </li>
        ))}
      </ul>
      <p className="text-xs text-tinta-tenue @2xl:hidden">Caja: efectivo sin el fondo.</p>

      {/* El detalle por medio y los gastos, solo del local con algo raro: como en el mensaje. */}
      {n.locales.filter((l) => l.detalle).map((l) => (
        <p key={l.local} className="hidden text-sm text-tinta-suave @2xl:block">
          <span className="text-tinta">Detalle de {nombreLocal(estado, l.local)}:</span> {l.detalle}
        </p>
      ))}
      {n.conjuntos > 0 ? (
        <p className="text-sm text-tinta-suave">
          Gastos conjuntos <span className={`${MONO} text-tinta`}>{pesos(n.conjuntos)}</span> · no salen de ninguna caja
        </p>
      ) : null}
      {n.recontactar > 0 ? (
        <p className="flex min-h-10 flex-wrap items-center gap-x-3 text-sm text-tinta-suave">
          <span><span className={MONO}>{n.recontactar}</span> {n.recontactar === 1 ? "cliente" : "clientes"} para recontactar</span>
          <button type="button" onClick={verClientes} className="ml-auto min-h-10 underline decoration-borde-fuerte underline-offset-3 hover:text-tinta">
            Ver en Clientes
          </button>
        </p>
      ) : null}
    </>
  );
}
