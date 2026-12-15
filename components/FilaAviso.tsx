import { useState } from "react";
import { ofrecerPremium } from "@/lib/acciones";
import { resolverAviso, responderAviso } from "@/lib/bot";
import { escribirleQueNoVino } from "@/lib/reservas";
import { aprobarRecordatorio, escribirle, mandarPromoRecontacto } from "@/lib/seguimiento";
import type { Aviso, Estado, LocalId } from "@/lib/tipos";
import { Chapa } from "./Chapa";
import type { Hacer } from "./Demo";

const TITULOS: Record<Aviso["tipo"], string> = {
  reserva: "Reservó por WhatsApp",
  persona: "Necesita que le contestes",
  premium: "Le toca repetir el premium",
  recordatorio: "Se pasó de su ritmo",
  recontactar: "No vuelve",
  noVino: "No vino a su reserva",
};

export function FilaAviso(props: { aviso: Aviso; estado: Estado; local: LocalId; hacer: Hacer; verConversacion: () => void }) {
  const { aviso, estado, local, hacer, verConversacion } = props;
  const [respuesta, setRespuesta] = useState("");
  const patente = estado.clientes.find((c) => c.id === aviso.clienteId)?.autos[0] ?? "";

  const responder = (evento: React.FormEvent) => {
    evento.preventDefault();
    if (respuesta.trim() === "") return;
    hacer((e) => responderAviso(e, local, aviso.id, respuesta), { texto: "Respuesta en el chat del cliente.", persona: "cliente" });
  };

  return (
    // En la computadora, el aviso a la izquierda y lo que se puede hacer, a la derecha.
    <li className="llega grid grid-cols-[minmax(0,1fr)] items-center gap-3 py-4 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-6 bajita:py-3">
      <div className="flex min-w-0 flex-col items-start gap-x-4 gap-y-1.5 sm:flex-row sm:items-center">
        <Chapa patente={patente} />
        <p className="min-w-0 leading-snug wrap-anywhere whitespace-pre-line">
          <span className="block font-medium">{TITULOS[aviso.tipo]}</span>
          {aviso.tipo === "persona" ? `«${aviso.texto}»` : aviso.texto}
        </p>
      </div>
      {aviso.tipo === "reserva" ? (
        <button type="button" onClick={() => hacer((e) => resolverAviso(e, local, aviso.id))} className="boton boton-secundario lg:justify-self-end">
          Visto
        </button>
      ) : aviso.tipo === "noVino" ? (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              hacer((e) => escribirleQueNoVino(e, local, aviso.id));
              verConversacion();
            }}
            className="boton boton-secundario flex-1 whitespace-nowrap"
          >
            Escribirle
          </button>
          <button
            type="button"
            onClick={() => hacer((e) => resolverAviso(e, local, aviso.id), { texto: "Aviso cerrado." })}
            className="boton flex-1 text-tinta-suave hover:text-tinta"
          >
            Cerrar
          </button>
        </div>
      ) : aviso.tipo === "recordatorio" ? (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => hacer((e) => aprobarRecordatorio(e, local, aviso.id), { texto: "Recordatorio en el chat del cliente.", persona: "cliente" })}
            className="boton boton-principal flex-1 whitespace-nowrap"
          >
            Mandárselo
          </button>
          <button type="button" onClick={() => hacer((e) => resolverAviso(e, local, aviso.id))} className="boton boton-secundario flex-1">
            No mandar
          </button>
        </div>
      ) : aviso.tipo === "recontactar" ? (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => hacer((e) => mandarPromoRecontacto(e, local, aviso.id), { texto: "Promo en el chat del cliente.", persona: "cliente" })}
            className="boton boton-principal whitespace-nowrap"
          >
            Mandar promo
          </button>
          <button
            type="button"
            onClick={() => {
              hacer((e) => escribirle(e, local, aviso.id));
              verConversacion();
            }}
            className="boton boton-secundario"
          >
            Escribirle
          </button>
          <button
            type="button"
            onClick={() => hacer((e) => resolverAviso(e, local, aviso.id), { texto: "Aviso descartado." })}
            className="boton col-span-2 text-tinta-suave hover:text-tinta"
          >
            Ya vino / descartar
          </button>
        </div>
      ) : aviso.tipo === "premium" ? (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => hacer((e) => ofrecerPremium(e, local, aviso.id), { texto: "Oferta en el chat del cliente.", persona: "cliente" })}
            className="boton boton-principal flex-1 whitespace-nowrap"
          >
            Ofrecérselo
          </button>
          <button type="button" onClick={() => hacer((e) => resolverAviso(e, local, aviso.id))} className="boton boton-secundario flex-1">
            Ahora no
          </button>
        </div>
      ) : (
        <form onSubmit={responder} className="flex gap-2">
          <input
            aria-label={`Respuesta para ${patente}`}
            name="respuesta"
            value={respuesta}
            onChange={(e) => setRespuesta(e.target.value)}
            placeholder="Escribí tu respuesta"
            maxLength={500}
            autoComplete="off"
            className="campo min-w-0 flex-1"
          />
          <button type="submit" className="boton boton-secundario">Responder</button>
        </form>
      )}
    </li>
  );
}
