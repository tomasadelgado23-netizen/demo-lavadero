import { ultimoLavado } from "@/lib/consultas";
import { recibirDeCliente, recibirDeDueno } from "@/lib/bot";
import { NEGOCIO } from "@/lib/negocio";
import { enlaceWhatsApp } from "@/lib/telefono";
import type { Estado } from "@/lib/tipos";
import { Chat } from "./Chat";
import { Compositor } from "./Compositor";
import type { Hacer } from "./Demo";
import { Opciones } from "./Opciones";

export type Persona = "cliente" | "dueno";

const PERSONAS = [
  { valor: "cliente", texto: "Cliente" },
  { valor: "dueno", texto: "Dueño" },
] as const;

const SUGERENCIAS: Record<Persona, string[]> = {
  cliente: ["Sábado a la mañana en el local 2", "¿Hacen limpieza de tapizado?"],
  dueno: ["¿Cuánto facturé hoy en cada local?", "¿Cómo cerró la caja?", "¿Quién no vuelve hace un mes?"],
};

/** El teléfono de quien recibe los mensajes. En escritorio se abre cuando llega un WhatsApp. */
export function Telefono(props: {
  estado: Estado;
  hacer: Hacer;
  persona: Persona;
  setPersona: (p: Persona) => void;
}) {
  const { estado, hacer, persona, setPersona } = props;
  const cliente = estado.clientes.find((c) => c.id === estado.clienteActivo);
  const esDueno = persona === "dueno";
  const mensajes = esDueno ? estado.chatDueno : cliente ? (estado.chats[cliente.id] ?? []) : [];
  const ultimo = mensajes.at(-1);
  const enlace = !esDueno && cliente && ultimo?.de === "bot" ? enlaceWhatsApp(cliente.telefono, ultimo.texto) : null;

  const enviar = (texto: string) =>
    hacer((e) => (esDueno ? recibirDeDueno(e, texto) : cliente ? recibirDeCliente(e, cliente.id, texto) : e), {
      texto: "Mensaje enviado.",
      persona,
    });

  return (
    // En escritorio se dibuja un celular; en el celular de verdad, el chat ocupa la pantalla.
    <div className="flex min-h-0 w-full lg:my-6 lg:mr-5 lg:rounded-[44px] lg:bg-linear-to-b lg:from-[#3a3a3e] lg:to-[#222225] lg:p-2.5 lg:shadow-[0_24px_48px_rgb(0_0_0/0.4),inset_0_1px_0_rgb(255_255_255/0.14)] bajita:my-3 bajita:mr-3">
    <div className="flex min-h-0 w-full flex-col bg-chat text-chat-tinta lg:overflow-hidden lg:rounded-[34px]">
      <div aria-hidden className="hidden h-7 justify-center bg-chat-barra pt-2.5 lg:flex bajita:hidden">
        <span className="h-6 w-22 rounded-full bg-black" />
      </div>
      <div className="space-y-2 bg-chat-barra px-4 py-2 lg:flex lg:flex-row-reverse lg:items-center lg:justify-between lg:gap-3 lg:space-y-0 lg:py-1.5">
        <Opciones nombre="persona" rotulo="De quién es el teléfono" opciones={PERSONAS} valor={persona} alCambiar={setPersona} oscuro />
        <div className="min-w-0 leading-tight">
          <h2 className="font-medium">{NEGOCIO}</h2>
          <p className="text-sm text-tinta-suave">
            WhatsApp simulado{!esDueno && cliente ? `, ${cliente.nombre ?? cliente.autos.join(" y ")}` : ""}
          </p>
        </div>
      </div>

      <Chat
        key={esDueno ? "dueno" : (cliente?.id ?? "nadie")}
        mensajes={mensajes}
        patente={(cliente && ultimoLavado(estado, cliente.id)?.patente) ?? cliente?.autos[0] ?? ""}
        vacio={
          esDueno
            ? "A las 21 te llega acá el reporte de los dos locales. También podés preguntar cuando quieras."
            : cliente
              ? "Cuando el auto esté listo, el aviso llega acá."
              : "Cargá un auto y tocá Listo: el aviso llega acá."
        }
      />

      {enlace ? (
        <a
          href={enlace}
          target="_blank"
          rel="noopener noreferrer"
          className="mx-3 mb-2 flex min-h-11 lg:mb-0 lg:min-h-9 items-center justify-center text-center font-medium text-tinta underline decoration-tinta-tenue underline-offset-4"
        >
          Mandarlo de verdad desde mi WhatsApp
        </a>
      ) : null}
      {esDueno || cliente ? (
        <Compositor key={`compositor-${persona}`} sugerencias={SUGERENCIAS[persona]} alEnviar={enviar} />
      ) : null}
    </div>
    </div>
  );
}
