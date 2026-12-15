import { recibirDeCliente } from "@/lib/bot";
import { verTelefonoDe } from "@/lib/acciones";
import { chatDe, conversaciones } from "@/lib/consultas";
import { hora } from "@/lib/formato";
import { enlaceWhatsApp } from "@/lib/telefono";
import { nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { Chat } from "./Chat";
import { Compositor } from "./Compositor";
import type { Hacer } from "./Demo";

const SUGERENCIAS = ["Sábado a la mañana", "¿Hacen limpieza de tapizado?", "Gracias"];

/**
 * Lo que antes estaba en el teléfono simulado: el chat con cada cliente. Lo
 * último del bot se puede mandar de verdad desde el WhatsApp propio (wa.me):
 * sin piloto pago no hay WhatsApp conectado. La respuesta del cliente se
 * escribe acá, rotulada como simulada, para ver cómo contesta el bot. Cada
 * local tiene su WhatsApp: acá están solo las conversaciones del local.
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
  const nombre = (id: string) => {
    const c = estado.clientes.find((x) => x.id === id);
    return c?.nombre ?? c?.autos.join(" y ") ?? "";
  };

  return (
    <div className="mt-5 grid gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <ul aria-label="Conversaciones" className="max-h-[60dvh] divide-y divide-borde overflow-y-auto border-y border-borde">
        {lista.map(({ cliente: c, ultimo }) => (
          <li key={c.id}>
            <button
              type="button"
              aria-current={c.id === cliente.id ? "true" : undefined}
              onClick={() => hacer((e) => verTelefonoDe(e, local, c.id))}
              className={`block w-full px-3 py-2.5 text-left transition-colors ${c.id === cliente.id ? "bg-superficie" : "hover:bg-superficie/60"}`}
            >
              <span className="flex justify-between gap-2">
                <span className="truncate font-medium">{nombre(c.id)}</span>
                <span className="font-mono text-xs text-tinta-tenue tabular-nums">{hora(ultimo.hora)}</span>
              </span>
              <span className="block truncate text-sm text-tinta-suave">{ultimo.texto}</span>
            </button>
          </li>
        ))}
      </ul>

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
        <div className="border-t border-borde">
          <p className="px-3 pt-2 text-sm text-tinta-suave">
            Respuesta del cliente al WhatsApp de {nombreLocal(local)} (simulada), para ver qué contesta el bot
          </p>
          <Compositor
            key={cliente.id}
            sugerencias={SUGERENCIAS}
            alEnviar={(texto) => hacer((e) => recibirDeCliente(e, local, cliente.id, texto), { texto: "Respuesta simulada enviada." })}
          />
        </div>
      </section>
    </div>
  );
}
