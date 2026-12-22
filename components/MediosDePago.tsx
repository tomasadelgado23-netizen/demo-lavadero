import { useState, type MouseEvent } from "react";
import { AYUDA_SIN_CUENTAS, PREGUNTA_SIN_CUENTAS, pideConfirmarSinCuenta } from "@/lib/cuentas";
import { MEDIOS, nombreMedio } from "@/lib/negocio";
import type { MedioId } from "@/lib/tipos";

type Boton = { clave: string; medio: MedioId; cuenta?: string; texto: string; rotulo?: string };
export type AlCobrar = (ev: MouseEvent, medio: MedioId, cuenta?: string) => void;

/**
 * Los cuatro medios, abiertos por «Cobrar»: un toque y queda cobrado. `cuentas`
 * (siempre `cuentasDe(estado)`, así el aviso de abajo mira la lista real): con alguna, la transferencia va en un botón por cuenta (S7), así queda dicho a
 * cuál entró. Con `angosto` (un carril del Mostrador), siempre de a dos por fila;
 * un nombre largo («Transf. Mercado Pago») baja de renglón en vez de cortarse.
 * Sin ninguna cuenta cargada, «Transferencia» pregunta antes de cobrar (QA 23/12, S3).
 */
export function MediosDePago(props: { id: string; patente: string; alCobrar: AlCobrar; cuentas: string[]; angosto?: boolean }) {
  const { id, patente, alCobrar, cuentas, angosto = false } = props;
  const [sinCuenta, setSinCuenta] = useState(false);
  const botones = MEDIOS.flatMap((m): Boton[] =>
    m === "transferencia" && cuentas.length > 0
      ? cuentas.map((c) => ({ clave: `${m}-${c}`, medio: m, cuenta: c, texto: `Transf. ${c}`, rotulo: `Transferencia a ${c}` }))
      : [{ clave: m, medio: m, texto: nombreMedio(m) }],
  );
  if (sinCuenta) {
    return (
      <div id={id} role="group" aria-label={`Transferencia sin cuenta, ${patente}`} className="grid gap-2">
        <p className="text-sm font-medium">{PREGUNTA_SIN_CUENTAS}</p>
        <p className="text-sm text-tinta-suave">{AYUDA_SIN_CUENTAS}</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={(ev) => alCobrar(ev, "transferencia")} className="boton boton-secundario min-w-0 px-2 py-1.5 leading-tight">
            Cobrar igual
          </button>
          <button type="button" autoFocus onClick={() => setSinCuenta(false)} className="boton min-w-0 px-2 py-1.5 leading-tight text-tinta-suave shadow-[inset_0_0_0_1px_var(--borde)] hover:bg-hundido">
            Cancelar
          </button>
        </div>
      </div>
    );
  }
  const tocar = (ev: MouseEvent, b: Boton) => (pideConfirmarSinCuenta(b.medio, cuentas) ? setSinCuenta(true) : alCobrar(ev, b.medio, b.cuenta));
  return (
    <div id={id} role="group" aria-label={`Cómo pagó el ${patente}`} className={`grid grid-cols-2 gap-2 ${angosto ? "" : "sm:grid-cols-4"}`}>
      {botones.map((b) => (
        <button key={b.clave} type="button" onClick={(ev) => tocar(ev, b)} aria-label={b.rotulo} className="boton boton-secundario min-w-0 px-2 py-1.5 leading-tight">
          {b.texto}
        </button>
      ))}
    </div>
  );
}
