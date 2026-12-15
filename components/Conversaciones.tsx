import { recibirDeCliente } from "@/lib/bot";
import { verTelefonoDe } from "@/lib/acciones";
import { chatDe, conversaciones } from "@/lib/consultas";
import { enlaceWhatsApp } from "@/lib/telefono";
import { nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { Chat } from "./Chat";
import { Compositor } from "./Compositor";
import { ContestarEncargado } from "./ContestarEncargado";
import type { Hacer } from "./Demo";
import { ListaConversaciones } from "./ListaConversaciones";

/** Las respuestas que muestran lo que hace el bot (S9, S13): «¿puedo ir?» (dice el horario, no reserva), consulta y baja. */
const SUGERENCIAS = ["¿Puedo ir el sábado a la mañana?", "¿Cuánto sale el premium?", "¿Arreglan rayones?", "BAJA", "Gracias"];

/**
 * El chat con cada cliente, en el WhatsApp de este local. Lo último del bot se
 * puede mandar de verdad desde el WhatsApp propio: sin piloto pago no hay
 * WhatsApp conectado. La respuesta del cliente se escribe acá, rotulada como
 * simulada, para ver cómo contesta el bot. Si el bot se lo pasó al encargado,
 * se le contesta acá mismo.
 */
export function Conversaciones({ estado, local, hacer }: { estado: Estado; local: LocalId; hacer: Hacer }) {
  const lista = conversaciones(estado, local);
  const activo = estado.locales[local].clienteActivo;
  const elegida = lista.find((c) => c.cliente.id === activo) ?? lista[0];

  if (!elegida) {
    return <p className="mt-6 border-t-2 border-tinta pt-4 text-tinta-suave">Todavía no hay mensajes. Cargá un auto y tocá Listo: el aviso aparece acá.</p>;
  }

  const { cliente } = elegida;
  const mensajes = chatDe(estado, local, cliente.id);
  const ultimoDelBot = mensajes.findLast((m) => m.de === "bot");
  const enlace = ultimoDelBot ? enlaceWhatsApp(cliente.telefono, ultimoDelBot.texto) : null;
  const paraElEncargado = estado.locales[local].avisos.find((a) => a.clienteId === cliente.id && a.tipo === "persona" && !a.resuelto);
  const nombre = (id: string) => {
    const c = estado.clientes.find((x) => x.id === id);
    return c?.nombre ?? c?.autos.join(" y ") ?? "";
  };

  return (
    <div className="mt-5 grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <ListaConversaciones
        lista={lista}
        ahora={estado.ahora}
        elegido={cliente.id}
        nombre={nombre}
        elegir={(id) => hacer((e) => verTelefonoDe(e, local, id))}
      />

      <section aria-label={`Chat con ${nombre(cliente.id)}`} className="flex min-h-0 flex-col overflow-hidden rounded-xl bg-chat text-chat-tinta">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-chat-barra px-4 py-2">
          <p className="min-w-0 leading-tight">
            <span className="block font-medium">{nombre(cliente.id)}</span>
            <span className="font-mono text-sm text-tinta-suave tabular-nums">{cliente.telefono}</span>
          </p>
          {enlace ? (
            <a href={enlace} target="_blank" rel="noopener noreferrer" className="boton boton-principal whitespace-nowrap">
              Enviar por WhatsApp
            </a>
          ) : (
            <span className="text-sm text-tinta-suave">Teléfono de ejemplo: cargá un auto con tu número para mandarlo de verdad.</span>
          )}
        </div>
        <div className="flex h-[34dvh] min-h-48 flex-col">
          <Chat key={cliente.id} mensajes={mensajes} vacio="Sin mensajes." />
        </div>
        {paraElEncargado ? <ContestarEncargado key={paraElEncargado.id} aviso={paraElEncargado} local={local} hacer={hacer} /> : null}
        <div className="border-t border-borde">
          <p className="px-3 pt-2 text-sm text-tinta-suave">
            <span className="font-medium text-tinta">Respuesta simulada del cliente</span> al WhatsApp de {nombreLocal(local)}: tocá una o
            escribila, y mirá qué hace el bot.
          </p>
          <Compositor
            key={cliente.id}
            sugerencias={SUGERENCIAS}
            alEnviar={(texto) => hacer((e) => recibirDeCliente(e, local, cliente.id, texto), { texto: "Respuesta simulada del cliente: el bot ya contestó." })}
          />
        </div>
      </section>
    </div>
  );
}
