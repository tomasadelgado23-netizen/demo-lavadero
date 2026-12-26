import type { MouseEvent } from "react";
import type { Movimiento } from "@/lib/consultas";
import { diaMes, diasEntre, hora, horaConDia, pesos } from "@/lib/formato";
import { nombreMedio } from "@/lib/negocio";
import type { Lavado, MedioId } from "@/lib/tipos";
import { Chapa } from "./Chapa";
import { IconoBillete } from "./Iconos";
import { MediosDePago, type AlCobrar } from "./MediosDePago";

/**
 * Una fila de «Movimientos de hoy» (S23). En la computadora, columnas: hora,
 * patente, detalle, medio, monto y acción. En el celular, la patente, el monto y
 * la acción arriba, y el detalle (con la hora y el medio) abajo.
 */
export const FILA =
  "grid min-h-12 items-center gap-x-3 gap-y-1 border-t border-borde py-1.5 pr-3 pl-4 max-lg:grid-cols-[auto_minmax(0,1fr)_auto] max-lg:py-2 lg:grid-cols-[3.5rem_6rem_minmax(0,1fr)_8.5rem_6.75rem_10.5rem] lg:gap-x-5 lg:pl-5";
export const HORA = "font-mono text-[0.8125rem] text-tinta-suave tabular-nums max-lg:hidden";
export const LUGAR = { patente: "max-lg:col-start-1 max-lg:row-start-1", monto: "max-lg:col-start-2 max-lg:row-start-1", accion: "max-lg:col-start-3 max-lg:row-start-1 max-lg:row-span-2", detalle: "max-lg:col-span-2 max-lg:col-start-1 max-lg:row-start-2" };
export const DETALLE = `min-w-0 truncate text-sm max-lg:whitespace-normal max-lg:text-[0.8125rem] max-lg:text-tinta-suave ${LUGAR.detalle}`;
export const ACCION = "min-h-11 rounded-lg px-2.5 text-sm font-medium underline decoration-borde-fuerte underline-offset-3 hover:bg-hundido hover:decoration-tinta-suave lg:min-h-9";

/** Efectivo, con su billete: lo que pasa por la caja se ve de un vistazo. Una transferencia, con su cuenta (S7). */
export const Medio = ({ medio, cuenta, tenue = false }: { medio: MedioId; cuenta?: string; tenue?: boolean }) => (
  <span className={`flex items-center gap-1.5 text-[0.8125rem] whitespace-nowrap max-lg:hidden ${tenue ? "text-tinta-tenue" : "text-tinta-suave"}`} title={cuenta}>
    {medio === "efectivo" ? <IconoBillete /> : null}
    <span className="truncate">{cuenta ? `Transf. ${cuenta}` : nombreMedio(medio)}</span>
  </span>
);
const conCuenta = (medio: MedioId, cuenta?: string) => (cuenta ? `${nombreMedio(medio)} a ${cuenta}` : nombreMedio(medio));

/** Un auto que falta cobrar, con el día si no quedó listo hoy (QA final, S1): «Cobrar» abre los cuatro medios en el lugar (S5, dos toques). */
export function FilaPendiente(props: {
  lavado: Lavado;
  ahora: number;
  trabajo: string;
  abierta: boolean;
  alAbrir: (ev: MouseEvent) => void;
  alCerrar: () => void;
  alCobrar: AlCobrar;
  cuentas: string[];
}) {
  const { lavado: l, ahora, trabajo, abierta, alAbrir, alCerrar, alCobrar, cuentas } = props;
  const grupo = `medios-${l.id}`;
  const termino = l.listo ?? 0;
  const listo = `listo ${horaConDia(termino, ahora)}`;
  return (
    <li className="bg-superficie" onKeyDown={(e) => e.key === "Escape" && abierta && alCerrar()}>
      <div className={FILA}>
        {diasEntre(termino, ahora) === 0 ? (
          <span className={HORA}>{hora(termino)}</span>
        ) : (
          // La columna es angosta: el día a la vista y el resto en el título.
          <span className={`${HORA} relative`} title={listo}>
            <span aria-hidden>{diaMes(termino)}</span>
            <span className="sr-only">{listo}</span>
          </span>
        )}
        <span className={LUGAR.patente}><Chapa patente={l.patente} mini /></span>
        <span className={DETALLE} title={trabajo}>
          <span className="lg:hidden">{listo} · </span>
          {trabajo}
        </span>
        <span className="text-[0.8125rem] text-tinta-tenue max-lg:hidden">sin cobrar</span>
        <span className={`text-right font-mono font-medium tabular-nums max-lg:text-left ${LUGAR.monto}`}>{pesos(l.importe)}</span>
        <span className={`flex justify-end ${LUGAR.accion}`}>
          <button
            type="button"
            onClick={alAbrir}
            aria-expanded={abierta}
            aria-controls={grupo}
            aria-label={`${abierta ? "Cerrar" : "Cobrar"} ${l.patente}`}
            className={`boton min-h-11 min-w-21 px-4 text-sm lg:min-h-9 ${abierta ? "text-tinta-suave shadow-[inset_0_0_0_1px_var(--borde)] hover:bg-hundido" : "boton-secundario"}`}
          >
            {abierta ? "Cerrar" : "Cobrar"}
          </button>
        </span>
      </div>
      {abierta ? (
        <div ref={(el) => {
          el?.scrollIntoView({ block: "nearest" });
        }} className="mr-3 mb-2.5 ml-4 grid gap-2 rounded-[10px] bg-hundido px-3 py-2.5 lg:ml-5">
          <p className="text-sm text-tinta-suave">
            ¿Cómo pagó el <span className="font-cartel text-base tracking-wide text-tinta">{l.patente}</span>?{" "}
            <span className="font-mono text-tinta tabular-nums">{pesos(l.importe)}</span>
          </p>
          <MediosDePago id={grupo} patente={l.patente} alCobrar={alCobrar} cuentas={cuentas} />
        </div>
      ) : null}
    </li>
  );
}

/** Un cobro de hoy. «Deshacer» lo devuelve a «Falta cobrar» (se tocó el medio equivocado). */
export function FilaCobro({ mov, trabajo, deshacer }: { mov: Extract<Movimiento, { tipo: "cobro" }>; trabajo: string; deshacer: () => void }) {
  const { lavado: l } = mov;
  const medio = l.cobro?.medio ?? "efectivo";
  const cuenta = l.cobro?.cuenta;
  return (
    <li className={FILA}>
      <span className={HORA}>{hora(mov.hora)}</span>
      <span className={LUGAR.patente}><Chapa patente={l.patente} mini /></span>
      <span className={DETALLE} title={trabajo}>
        <span className="lg:hidden">{hora(mov.hora)} · {conCuenta(medio, cuenta)} · </span>
        {trabajo}
      </span>
      <Medio medio={medio} cuenta={cuenta} />
      <span className={`text-right font-mono font-medium tabular-nums max-lg:text-left ${LUGAR.monto}`}>{pesos(mov.monto)}</span>
      <span className={`flex justify-end ${LUGAR.accion}`}>
        <button type="button" onClick={deshacer} className={ACCION} aria-label={`Deshacer el cobro del ${l.patente}`}>
          Deshacer
        </button>
      </span>
    </li>
  );
}
