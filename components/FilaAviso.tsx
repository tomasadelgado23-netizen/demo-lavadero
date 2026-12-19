import { useId } from "react";
import { probar, type Pedido } from "@/lib/comandos";
import { enlaceParaMandar } from "@/lib/consultas";
import { enlaceChat } from "@/lib/telefono";
import type { Aviso, Estado, LocalId } from "@/lib/tipos";
import { Chapa } from "./Chapa";
import type { Hacer } from "./tipos-app";

const TITULOS: Record<Aviso["tipo"], string> = {
  baja: "Pidió la baja de promos",
  premium: "Le toca repetir el premium",
  recordatorio: "Se pasó de su ritmo",
  recontactar: "No vuelve",
};

export function FilaAviso({ aviso, estado, local, hacer }: { aviso: Aviso; estado: Estado; local: LocalId; hacer: Hacer }) {
  const cliente = estado.clientes.find((c) => c.id === aviso.clienteId);
  const patente = cliente?.autos[0] ?? "";
  const nombre = cliente?.nombre ?? patente;
  // Los botones se repiten en cada fila: el lector de pantalla los describe con el aviso de su fila.
  const idAviso = useId();
  /** Lo que llevan los pedidos sobre este aviso. */
  const delAviso = { local, avisoId: aviso.id };
  /** Un WhatsApp a este cliente: se manda desde el teléfono, con el texto escrito (S7). */
  const alCliente = (tipo: "aprobarRecordatorio" | "mandarPromoRecontacto" | "ofrecerPremium", que: string) => {
    const pedido: Pedido = { tipo, datos: delAviso };
    const r = probar(estado, pedido);
    hacer(pedido, { texto: `${que} para ${nombre}: mandáselo desde WhatsApp.`, enlace: r.ok ? enlaceParaMandar(r.estado, local, aviso.clienteId) : null });
  };
  /** Lo que no le escribe al cliente: cerrar el aviso o darle la baja. */
  const conAviso = (tipo: "resolverAviso" | "darDeBaja" | "escribirle"): Pedido => ({ tipo, datos: delAviso });
  /** «Escribirle» abre su chat en el WhatsApp propio; queda anotado como recontactado. */
  const chat = cliente ? enlaceChat(cliente.telefono) : null;
  const escribir = () =>
    hacer(conAviso("escribirle"), {
      texto: chat ? `Anotado: le escribís a ${nombre} desde tu WhatsApp.` : `Anotado: le escribís a ${nombre} desde tu WhatsApp (${cliente?.telefono ?? ""}).`,
      enlace: chat,
    });

  return (
    // En la computadora, el aviso a la izquierda y lo que se puede hacer, a la derecha.
    <li className="llega grid grid-cols-[minmax(0,1fr)] items-center gap-3 py-4 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-6 bajita:py-3">
      <div className="flex min-w-0 flex-col items-start gap-x-4 gap-y-1.5 sm:flex-row sm:items-center">
        <Chapa patente={patente} />
        <p id={idAviso} className="min-w-0 leading-snug wrap-anywhere whitespace-pre-line">
          <span className="block font-medium">{TITULOS[aviso.tipo]}</span>
          {aviso.tipo === "baja" ? `${cliente?.nombre ?? patente}: «${aviso.texto}»` : aviso.texto}
        </p>
      </div>
      {aviso.tipo === "recordatorio" ? (
        <div className="flex gap-2">
          <button
            type="button"
            aria-describedby={idAviso}
            onClick={() => alCliente("aprobarRecordatorio", "Recordatorio")}
            className="boton boton-principal flex-1 whitespace-nowrap"
          >
            Mandárselo
          </button>
          <button type="button" aria-describedby={idAviso} onClick={() => hacer(conAviso("resolverAviso"))} className="boton boton-secundario flex-1">
            No mandar
          </button>
        </div>
      ) : aviso.tipo === "recontactar" ? (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-describedby={idAviso}
            onClick={() => alCliente("mandarPromoRecontacto", "Promo")}
            className="boton boton-principal whitespace-nowrap"
          >
            Mandar promo
          </button>
          <button type="button" aria-describedby={idAviso} onClick={escribir} className="boton boton-secundario">
            Escribirle
          </button>
          <button
            type="button"
            aria-describedby={idAviso}
            onClick={() => hacer(conAviso("resolverAviso"), { texto: "Aviso descartado." })}
            className="boton col-span-2 text-tinta-suave hover:text-tinta"
          >
            Ya vino / descartar
          </button>
        </div>
      ) : aviso.tipo === "premium" ? (
        <div className="flex gap-2">
          <button
            type="button"
            aria-describedby={idAviso}
            onClick={() => alCliente("ofrecerPremium", "Oferta del premium")}
            className="boton boton-principal flex-1 whitespace-nowrap"
          >
            Ofrecérselo
          </button>
          <button type="button" aria-describedby={idAviso} onClick={() => hacer(conAviso("resolverAviso"))} className="boton boton-secundario flex-1">
            Ahora no
          </button>
        </div>
      ) : (
        // La baja la da el encargado (S14): no se le escribe al cliente, así que no va en ámbar.
        <div className="flex gap-2">
          <button
            type="button"
            aria-describedby={idAviso}
            onClick={() => hacer(conAviso("darDeBaja"), { texto: `${nombre} ya no recibe promos, en los dos locales. No se le escribió.` })}
            className="boton boton-fuerte flex-1 whitespace-nowrap"
          >
            Dar de baja
          </button>
          <button type="button" aria-describedby={idAviso} onClick={() => hacer(conAviso("resolverAviso"), { texto: "Aviso descartado." })} className="boton boton-secundario flex-1">
            Descartar
          </button>
        </div>
      )}
    </li>
  );
}
