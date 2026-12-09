import { useState } from "react";
import { resolverAviso, responderAviso } from "@/lib/bot";
import type { Aviso, Estado } from "@/lib/tipos";
import { Chapa } from "./Chapa";
import type { Hacer } from "./Demo";

/** Lo que el bot le pasa al encargado: reservas y mensajes que no entendió. */
export function Avisos({ estado, hacer }: { estado: Estado; hacer: Hacer }) {
  const abiertos = estado.avisos.filter((a) => !a.resuelto);
  if (abiertos.length === 0) return null;
  return (
    <section aria-labelledby="avisos" className="rounded-lg bg-gamuza-suave p-4">
      <h2 id="avisos" className="font-cartel text-2xl font-bold">Para vos</h2>
      <ul className="mt-2 space-y-5">
        {abiertos.map((a) => (
          <FilaAviso key={a.id} aviso={a} estado={estado} hacer={hacer} />
        ))}
      </ul>
    </section>
  );
}

function FilaAviso({ aviso, estado, hacer }: { aviso: Aviso; estado: Estado; hacer: Hacer }) {
  const [respuesta, setRespuesta] = useState("");
  const patente = estado.clientes.find((c) => c.id === aviso.clienteId)?.patente ?? "";

  const responder = (evento: React.FormEvent) => {
    evento.preventDefault();
    if (respuesta.trim() === "") return;
    hacer((e) => responderAviso(e, aviso.id, respuesta), { texto: "Respuesta enviada.", persona: "cliente" });
  };

  return (
    <li className="llega">
      <div className="flex items-center gap-4">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-x-4 gap-y-1.5 sm:flex-row sm:items-center">
        <Chapa patente={patente} />
        <p className="min-w-0 leading-snug wrap-anywhere whitespace-pre-line">
          <span className="block font-semibold">
            {aviso.tipo === "reserva" ? "Reservó por WhatsApp" : "Necesita que le contestes"}
          </span>
          {aviso.tipo === "reserva" ? aviso.texto : `«${aviso.texto}»`}
        </p>
        </div>
        {aviso.tipo === "reserva" ? (
          <button type="button" onClick={() => hacer((e) => resolverAviso(e, aviso.id))} className="boton boton-secundario">
            Visto
          </button>
        ) : null}
      </div>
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
