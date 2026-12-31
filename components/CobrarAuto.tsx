import { useState, type MouseEvent } from "react";
import { leerPrecio } from "@/lib/pesos";
import type { Lavado, MedioId } from "@/lib/tipos";
import { CampoTotal } from "./CampoTotal";
import { MediosDePago, type AlCobrar } from "./MediosDePago";

/** El total, que se puede cambiar cuando viene el cliente (cola-y-carga, S4), y cómo pagó: en la hoja del auto y en Caja. */
export function CobrarAuto(props: { id: string; lavado: Lavado; /** El precio de lista (`precioDeLista`). */ lista: number; cuentas: string[]; alCobrar: AlCobrar; angosto?: boolean }) {
  const { id, lavado, lista, cuentas, alCobrar, angosto } = props;
  const [escrito, setEscrito] = useState<string>();
  const [error, setError] = useState<string>();
  const idTotal = `${id}-total`;
  const cobrar = (ev: MouseEvent, medio: MedioId, cuenta?: string) => {
    const leido = escrito === undefined ? null : leerPrecio(escrito);
    if (leido && !leido.ok) {
      setError(leido.error);
      document.getElementById(idTotal)?.focus();
      return;
    }
    // Sin cambiarlo no va: el cobro es el de siempre.
    alCobrar(ev, medio, cuenta, leido && leido.pesos !== lavado.importe ? leido.pesos : undefined);
  };
  return (
    <div className={`grid ${angosto ? "gap-5.5" : "gap-3"}`}>
      <CampoTotal
        id={idTotal}
        valor={lavado.importe}
        lista={lista}
        escrito={escrito}
        setEscrito={(v) => {
          setEscrito(v);
          setError(undefined);
        }}
        error={error}
      />
      <MediosDePago id={id} patente={lavado.patente} cuentas={cuentas} angosto={angosto} alCobrar={cobrar} />
    </div>
  );
}
