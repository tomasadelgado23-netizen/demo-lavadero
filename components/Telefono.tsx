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

/** El teléfono de quien recibe los mensajes. En escritorio está siempre a la vista. */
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
    <div className="flex min-h-0 w-full flex-col bg-chat lg:border-l lg:border-borde">
      <div className="sobre-oscuro space-y-2 bg-petroleo-claro px-4 py-2 text-superficie lg:flex lg:flex-row-reverse lg:items-center lg:justify-between lg:gap-3 lg:space-y-0 lg:py-1">
        <Opciones nombre="persona" rotulo="De quién es el teléfono" opciones={PERSONAS} valor={persona} alCambiar={setPersona} oscuro />
        <div className="min-w-0 leading-tight">
          <h2 className="font-semibold">{NEGOCIO}</h2>
          <p className="text-sm text-sobre-petroleo">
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
          className="mx-3 mb-2 flex min-h-11 lg:mb-0 lg:min-h-9 items-center justify-center text-center font-semibold text-petroleo underline underline-offset-4"
        >
          Mandarlo de verdad desde mi WhatsApp
        </a>
      ) : null}
      {esDueno || cliente ? (
        <Compositor key={`compositor-${persona}`} sugerencias={SUGERENCIAS[persona]} alEnviar={enviar} />
      ) : null}
    </div>
  );
}
