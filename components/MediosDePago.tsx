import { useRef, useState, type MouseEvent } from "react";
import { AYUDA_SIN_CUENTAS, PREGUNTA_SIN_CUENTAS, pideConfirmarSinCuenta } from "@/lib/cuentas";
import { nombreMedio } from "@/lib/negocio";
import type { MedioId } from "@/lib/tipos";
import { PAUSA_TRAS_ABRIR } from "@/lib/toques";
import { useOcupado } from "./usarOcupado";

/** `importe`: el total, si se cambió al cobrar. */
export type AlCobrar = (ev: MouseEvent, medio: MedioId, cuenta?: string, importe?: number) => void;
const SIN_TRANSFERENCIA: MedioId[] = ["efectivo", "debito", "credito"];

/**
 * Cómo pagó: un toque y queda cobrado. `cuentas` (siempre `cuentasDe(estado)`,
 * así el aviso de abajo mira la lista real): con alguna, la transferencia va en
 * un botón por cuenta (S7), así queda dicho a cuál entró. Con `angosto`, uno
 * debajo del otro. Sin ninguna cuenta cargada, «Transferencia» pregunta antes
 * de cobrar (QA 23/12, S3).
 */
export function MediosDePago(props: { id: string; patente: string; alCobrar: AlCobrar; cuentas: string[]; angosto?: boolean }) {
  const { id, patente, alCobrar, cuentas, angosto = false } = props;
  const [sinCuenta, setSinCuenta] = useState(false);
  const abrio = useRef(-Infinity);
  // Acá y no en `useCobro`: si otro equipo cobra ese auto, los medios se van y el cobro ya no está abierto.
  useOcupado("cobro", true);
  const boton = `boton boton-secundario min-w-0 px-2 leading-tight ${angosto ? "min-h-14 text-lg" : ""}`;
  const grilla = `grid gap-2 ${angosto ? "" : "grid-cols-2 sm:grid-cols-4"}`;

  if (sinCuenta) {
    // El segundo toque de un doble toque en «Transferencia» no cobra.
    const igual = (ev: MouseEvent) => ev.timeStamp - abrio.current >= PAUSA_TRAS_ABRIR && alCobrar(ev, "transferencia");
    return (
      <div id={id} role="group" aria-label={`Transferencia sin cuenta, ${patente}`} className="grid gap-2">
        <p>{PREGUNTA_SIN_CUENTAS}</p>
        <p className="text-tinta-suave">{AYUDA_SIN_CUENTAS}</p>
        <button type="button" onClick={igual} className={boton}>Cobrar igual</button>
        <button type="button" autoFocus onClick={() => setSinCuenta(false)} className="boton boton-quieto">Cancelar</button>
      </div>
    );
  }
  const tocar = (ev: MouseEvent, medio: MedioId) => {
    if (!pideConfirmarSinCuenta(medio, cuentas)) return alCobrar(ev, medio);
    abrio.current = ev.timeStamp;
    setSinCuenta(true);
  };
  const medios: MedioId[] = cuentas.length > 0 ? SIN_TRANSFERENCIA : [...SIN_TRANSFERENCIA, "transferencia"];
  return (
    <div id={id} role="group" aria-label={`Cómo pagó el ${patente}`} className={`grid ${angosto ? "gap-5.5" : "gap-3"}`}>
      <div className={grilla}>
        {medios.map((m) => (
          <button key={m} type="button" onClick={(ev) => tocar(ev, m)} className={boton}>{nombreMedio(m)}</button>
        ))}
      </div>
      {cuentas.length > 0 ? (
        <div role="group" aria-labelledby={`${id}-transferencia`}>
          <p id={`${id}-transferencia`} className="mb-1.5">Transferencia a</p>
          <div className={grilla}>
            {cuentas.map((c) => (
              <button key={c} type="button" onClick={(ev) => alCobrar(ev, "transferencia", c)} aria-label={`Transferencia a ${c}`} className={boton}>{c}</button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
