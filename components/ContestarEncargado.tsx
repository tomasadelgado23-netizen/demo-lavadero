import { useState } from "react";
import { responderAviso } from "@/lib/bot";
import type { Aviso, LocalId } from "@/lib/tipos";
import type { Hacer } from "./Demo";

/**
 * El bot le pasó la consulta al encargado (S9): se contesta acá mismo, sin ir a
 * Notificaciones. Contestar cierra el aviso y la conversación deja de esperar.
 */
export function ContestarEncargado({ aviso, local, hacer }: { aviso: Aviso; local: LocalId; hacer: Hacer }) {
  const [texto, setTexto] = useState("");
  const contestar = (evento: React.FormEvent) => {
    evento.preventDefault();
    if (texto.trim() === "") return;
    hacer((e) => responderAviso(e, local, aviso.id, texto), { texto: "Respuesta en el chat del cliente.", persona: "cliente" });
    setTexto("");
  };
  return (
    <form onSubmit={contestar} className="space-y-2 border-t border-borde bg-ambar-suave/40 p-3">
      <p className="text-sm">
        <span className="font-medium">Espera al encargado.</span> El bot no supo qué contestar y te lo pasó.
      </p>
      <div className="flex gap-2">
        <input
          aria-label="Respuesta del encargado"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Contestale como encargado"
          maxLength={500}
          autoComplete="off"
          className="campo min-w-0 flex-1"
        />
        <button type="submit" className="boton boton-principal">Contestar</button>
      </div>
    </form>
  );
}
