import { useId, type MouseEvent } from "react";
import { abrirWhatsApp } from "@/lib/abrir-whatsapp";
import { ensayar, type Pedido } from "@/lib/comandos";
import { enlaceParaMandar } from "@/lib/consultas";
import { patenteDelAviso, razonDelAviso } from "@/lib/razon-aviso";
import { enlaceChat } from "@/lib/telefono";
import type { Aviso, Estado, LocalId } from "@/lib/tipos";
import { toques } from "@/lib/toques";
import { Chapa } from "./Chapa";
import type { Hacer } from "./tipos-app";

/** Un aviso en un renglón: de quién es, por qué y lo que se puede hacer. */
export function FilaAviso({ aviso, estado, local, hacer }: { aviso: Aviso; estado: Estado; local: LocalId; hacer: Hacer }) {
  const cliente = estado.clientes.find((c) => c.id === aviso.clienteId);
  const patente = patenteDelAviso(aviso, cliente?.autos ?? []);
  const nombre = cliente?.nombre ?? patente;
  // Los botones se repiten en cada fila: el lector de pantalla los describe con el aviso de su fila.
  const idAviso = useId();
  /** Lo que llevan los pedidos sobre este aviso. */
  const delAviso = { local, avisoId: aviso.id };
  /** El aviso se va y el de abajo sube: el segundo toque le caería a otro (QA total, S13). */
  const alTocar = (que: () => void) => (ev: MouseEvent) => {
    if (toques.accion(ev.timeStamp)) que();
  };
  /** Un WhatsApp a este cliente: se manda desde el teléfono, con el texto escrito (S7). */
  const alCliente = (tipo: "aprobarRecordatorio" | "mandarPromoRecontacto" | "ofrecerPremium", que: string) => {
    const pedido: Pedido = { tipo, datos: delAviso };
    const queda = ensayar(estado, pedido);
    const texto = `${que} para ${nombre}.`;
    // Si no entra, no se abre nada: lo último escrito sería un mensaje viejo. `hacer` dice por qué.
    hacer(pedido, queda ? abrirWhatsApp(enlaceParaMandar(queda, local, aviso.clienteId), texto) : { texto });
  };
  /** «Escribirle» abre su chat en el WhatsApp propio; queda anotado como recontactado. */
  const chat = cliente ? enlaceChat(cliente.telefono) : null;
  const escribir = () =>
    hacer(
      { tipo: "escribirle", datos: delAviso },
      abrirWhatsApp(chat, `Anotado: le escribís a ${nombre} desde tu WhatsApp.`),
    );
  /** La acción exacta de cada aviso. La baja no le escribe al cliente (S14). */
  const accion = {
    recordatorio: { texto: "Mandar recordatorio", hacer: () => alCliente("aprobarRecordatorio", "Recordatorio") },
    recontactar: { texto: "Mandar promo", hacer: () => alCliente("mandarPromoRecontacto", "Promo") },
    premium: { texto: "Ofrecer premium", hacer: () => alCliente("ofrecerPremium", "Oferta del premium") },
    baja: {
      texto: "Dar de baja",
      hacer: () => hacer({ tipo: "darDeBaja", datos: delAviso }, { texto: `${nombre} ya no recibe promos, en los dos locales. No se le escribió.` }),
    },
  }[aviso.tipo];

  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 py-3 @3xl:grid-cols-[auto_minmax(0,1fr)_auto] @3xl:gap-x-5">
      {patente ? <Chapa patente={patente} /> : <span />}
      <p id={idAviso} className="min-w-0 leading-snug wrap-anywhere whitespace-pre-line tabular-nums">
        <span className="block font-medium">{cliente?.nombre ?? cliente?.telefono}</span>
        <span className="text-tinta-suave" title={aviso.texto}>
          {razonDelAviso(aviso)}
        </span>
      </p>
      {/* Sin botones llenos: puede haber muchos avisos a la vez. */}
      <div className="flex flex-wrap gap-1 @max-3xl:col-span-2">
        <button
          type="button"
          aria-describedby={idAviso}
          onClick={alTocar(() => hacer({ tipo: "resolverAviso", datos: delAviso }, { texto: "Aviso descartado." }))}
          className="boton text-tinta-suave hover:text-tinta"
        >
          Descartar
        </button>
        {aviso.tipo === "recontactar" ? (
          <button type="button" aria-describedby={idAviso} onClick={alTocar(escribir)} className="boton text-tinta-suave hover:text-tinta">
            Escribirle
          </button>
        ) : null}
        <button type="button" aria-describedby={idAviso} onClick={alTocar(accion.hacer)} className="boton boton-secundario min-w-48 @max-3xl:flex-1">
          {accion.texto}
        </button>
      </div>
    </li>
  );
}
