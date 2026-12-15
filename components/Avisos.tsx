import { avisosAbiertos } from "@/lib/consultas";
import type { Estado, LocalId } from "@/lib/tipos";
import { Conversaciones } from "./Conversaciones";
import { Pestanas } from "./Pestanas";
import type { Hacer } from "./Demo";
import { FilaAviso } from "./FilaAviso";

export type PestanaAvisos = "pendientes" | "conversaciones";

/**
 * Notificaciones al equipo del local (reservas, mensajes que el bot no entendió,
 * ceras vencidas, los que no vuelven) y el chat de su WhatsApp con cada cliente.
 */
export function PantallaAvisos(props: {
  estado: Estado;
  local: LocalId;
  hacer: Hacer;
  /** La pestaña la guarda Demo: elegir otro chat no la vuelve a Pendientes. */
  pestana: PestanaAvisos;
  elegirPestana: (p: PestanaAvisos) => void;
  verChat: (clienteId: string) => void;
}) {
  const { estado, local, hacer, verChat, pestana, elegirPestana } = props;
  const abiertos = avisosAbiertos(estado, local);
  return (
    <div className="mx-auto max-w-5xl">
      <Pestanas
        rotulo="Notificaciones"
        activa={pestana}
        alElegir={elegirPestana}
        pestanas={[
          { id: "pendientes", texto: "Pendientes", cuenta: abiertos.length },
          { id: "conversaciones", texto: "Conversaciones" },
        ]}
      />
      {pestana === "conversaciones" ? (
        <section aria-labelledby="conversaciones">
          <h2 id="conversaciones" className="text-xl font-medium">Conversaciones</h2>
          <p className="mt-1 text-tinta-suave">Lo que el WhatsApp le mandó a cada cliente y lo que contestó.</p>
          <Conversaciones estado={estado} local={local} hacer={hacer} />
        </section>
      ) : (
    <section aria-labelledby="avisos">
      <h2 id="avisos" className="text-xl font-medium">
        Notificaciones <span className="text-tinta-suave">({abiertos.length})</span>
      </h2>
      <p className="mt-1 text-tinta-suave">Lo que el WhatsApp no puede resolver solo: reservas, quién no vino a la suya, preguntas, a quién ofrecerle un premium y a quién recontactar.</p>
      {abiertos.length === 0 ? (
        <p className="mt-6 border-t-2 border-tinta pt-4 text-tinta-suave">No hay nada pendiente. Cuando un cliente reserve o pregunte algo, aparece acá.</p>
      ) : (
        <ul className="mt-5 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde">
          {abiertos.map((a) => (
            <FilaAviso key={a.id} aviso={a} estado={estado} local={local} hacer={hacer} verConversacion={() => verChat(a.clienteId)} />
          ))}
        </ul>
      )}
    </section>
      )}
    </div>
  );
}
