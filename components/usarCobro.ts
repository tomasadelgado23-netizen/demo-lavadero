import { useRef, useState, type MouseEvent } from "react";
import { pesos } from "@/lib/formato";
import { nombreMedio } from "@/lib/negocio";
import type { Lavado, MedioId } from "@/lib/tipos";
import { PAUSA_TRAS_ABRIR, PAUSA_TRAS_ACCION } from "@/lib/toques";
import type { Hacer } from "./tipos-app";

/**
 * «Cobrar» y cómo pagó, con las pausas contra el doble toque (después de un
 * cobro, la fila de abajo sube al mismo lugar). Lo usan Caja →
 * Falta cobrar (S23) y la hoja del auto; con `conDeshacer`, la confirmación
 * ofrece «Deshacer» (el auto vuelve a la lista).
 */
export function useCobro(hacer: Hacer, conDeshacer = false) {
  const [abierta, setAbierta] = useState<string | null>(null);
  const ultimoCobro = useRef(-Infinity);
  const ultimoAbrir = useRef(-Infinity);

  /** `ev.timeStamp` es la hora del toque que da el navegador: no se lee el reloj durante el render. */
  const enPausa = (ev: MouseEvent) => ev.timeStamp - ultimoCobro.current < PAUSA_TRAS_ACCION;
  const abrir = (ev: MouseEvent, id: string) => {
    if (enPausa(ev) || ev.timeStamp - ultimoAbrir.current < PAUSA_TRAS_ABRIR) return;
    ultimoAbrir.current = ev.timeStamp;
    setAbierta(abierta === id ? null : id);
  };
  /** `cuenta`: a qué cuenta entró una transferencia (S7). `importe`: el total, si se cambió al cobrar. */
  const cobrarUno = (ev: MouseEvent, l: Lavado, medio: MedioId, cuenta?: string, importe?: number) => {
    if (enPausa(ev)) return;
    ultimoCobro.current = ev.timeStamp;
    setAbierta(null);
    hacer({ tipo: "cobrar", datos: { lavadoId: l.id, medio, ...(cuenta === undefined ? {} : { cuenta }), ...(importe === undefined ? {} : { importe }) } }, {
      texto: `${l.patente}: ${pesos(importe ?? l.importe)} cobrados, ${nombreMedio(medio)}${cuenta ? ` a ${cuenta}` : ""}.`,
      ...(conDeshacer ? { deshacer: { tipo: "deshacerCobro", datos: { lavadoId: l.id } } } : {}),
    });
  };
  const cerrar = () => setAbierta(null);

  return { abierta, abrir, cobrarUno, cerrar };
}
