import { useState } from "react";
import { ofrecerPremium } from "@/lib/acciones";
import { resolverAviso, responderAviso } from "@/lib/bot";
import type { Aviso, Estado } from "@/lib/tipos";
import { Chapa } from "./Chapa";
import type { Hacer } from "./Demo";

/** Notificaciones al equipo: reservas, mensajes que el bot no entendió y ceras vencidas. */
export function Avisos({ estado, hacer }: { estado: Estado; hacer: Hacer }) {
  const abiertos = estado.avisos.filter((a) => !a.resuelto);
  if (abiertos.length === 0) return null;
  return (
    <section aria-labelledby="avisos" className="rounded-2xl bg-superficie p-5 ring-1 ring-borde ring-inset bajita:p-4">
      <h2 id="avisos" className="flex items-center gap-2 text-xl font-medium">
        <span aria-hidden className="size-2 rounded-full bg-ambar" />
        Para vos
      </h2>
      <ul className="mt-3 divide-y divide-borde">
        {abiertos.map((a) => (
          <FilaAviso key={a.id} aviso={a} estado={estado} hacer={hacer} />
        ))}
      </ul>
    </section>
  );
}

const TITULOS: Record<Aviso["tipo"], string> = {
  reserva: "Reservó por WhatsApp",
  persona: "Necesita que le contestes",
  premium: "Le toca repetir el premium",
};

function FilaAviso({ aviso, estado, hacer }: { aviso: Aviso; estado: Estado; hacer: Hacer }) {
  const [respuesta, setRespuesta] = useState("");
  const patente = estado.clientes.find((c) => c.id === aviso.clienteId)?.autos[0] ?? "";

  const responder = (evento: React.FormEvent) => {
    evento.preventDefault();
    if (respuesta.trim() === "") return;
    hacer((e) => responderAviso(e, aviso.id, respuesta), { texto: "Respuesta enviada.", persona: "cliente" });
  };

  return (
    <li className="llega py-4 first:pt-0 last:pb-0">
      <div className="flex items-center gap-4">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-x-4 gap-y-1.5 sm:flex-row sm:items-center">
        <Chapa patente={patente} />
        <p className="min-w-0 leading-snug wrap-anywhere whitespace-pre-line">
          <span className="block font-medium">{TITULOS[aviso.tipo]}</span>
          {aviso.tipo === "persona" ? `«${aviso.texto}»` : aviso.texto}
        </p>
        </div>
        {aviso.tipo === "reserva" ? (
          <button type="button" onClick={() => hacer((e) => resolverAviso(e, aviso.id))} className="boton boton-secundario">
            Visto
          </button>
        ) : null}
      </div>
      {aviso.tipo === "premium" ? (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => hacer((e) => ofrecerPremium(e, aviso.id), { texto: "Oferta enviada por WhatsApp.", persona: "cliente" })}
            className="boton boton-principal flex-1 whitespace-nowrap"
          >
            Ofrecérselo
          </button>
          <button type="button" onClick={() => hacer((e) => resolverAviso(e, aviso.id))} className="boton boton-secundario flex-1">
            Ahora no
          </button>
        </div>
      ) : null}
      {aviso.tipo === "persona" ? (
        <form onSubmit={responder} className="mt-3 flex gap-2">
          <input
            aria-label={`Respuesta para ${patente}`}
            value={respuesta}
            onChange={(e) => setRespuesta(e.target.value)}
            placeholder="Escribí tu respuesta"
            maxLength={500}
            autoComplete="off"
            className="campo min-w-0 flex-1"
          />
          <button type="submit" className="boton boton-secundario">Responder</button>
        </form>
      ) : null}
    </li>
  );
}
