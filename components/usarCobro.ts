import { useRef, useState, type MouseEvent } from "react";
import { pesos } from "@/lib/formato";
import { nombreMedio } from "@/lib/negocio";
import type { Lavado, MedioId } from "@/lib/tipos";
import type { Hacer } from "./tipos-app";

/**
 * Después de un cobro, la fila se va y la de abajo sube al mismo lugar: un
 * doble toque cobraba también el auto siguiente. Por eso, un rato después de
 * cobrar, la lista no toma toques.
 */
const PAUSA_TRAS_COBRO = 700;
/** Un doble toque en «Cobrar» abría y cerraba los medios: el segundo no cuenta. */
const PAUSA_TRAS_ABRIR = 400;

/**
 * «Cobrar» y cómo pagó, con las pausas contra el doble toque. Lo usan Caja →
 * Falta cobrar (S23) y «Para retirar» del Mostrador; con `conDeshacer`, la confirmación
 * ofrece «Deshacer» (el auto vuelve a la lista).
 */
export function useCobro(hacer: Hacer, conDeshacer = false) {
  const [abierta, setAbierta] = useState<string | null>(null);
  const ultimoCobro = useRef(-Infinity);
  const ultimoAbrir = useRef(-Infinity);

  /** `ev.timeStamp` es la hora del toque que da el navegador: no se lee el reloj durante el render. */
  const enPausa = (ev: MouseEvent) => ev.timeStamp - ultimoCobro.current < PAUSA_TRAS_COBRO;
  const abrir = (ev: MouseEvent, id: string) => {
    if (enPausa(ev) || ev.timeStamp - ultimoAbrir.current < PAUSA_TRAS_ABRIR) return;
    ultimoAbrir.current = ev.timeStamp;
    setAbierta(abierta === id ? null : id);
  };
  /** `cuenta`: a qué cuenta entró una transferencia (S7). */
  const cobrarUno = (ev: MouseEvent, l: Lavado, medio: MedioId, cuenta?: string) => {
    if (enPausa(ev)) return;
    ultimoCobro.current = ev.timeStamp;
    setAbierta(null);
    hacer({ tipo: "cobrar", datos: { lavadoId: l.id, medio, ...(cuenta === undefined ? {} : { cuenta }) } }, {
      texto: `${l.patente}: ${pesos(l.importe)} cobrados, ${nombreMedio(medio)}${cuenta ? ` a ${cuenta}` : ""}.`,
      ...(conDeshacer ? { deshacer: { tipo: "deshacerCobro", datos: { lavadoId: l.id } } } : {}),
    });
  };
  const cerrar = () => setAbierta(null);

  return { abierta, abrir, cobrarUno, cerrar };
}
