import { avisosAbiertos } from "@/lib/consultas";
import type { Estado, LocalId } from "@/lib/tipos";
import type { Hacer } from "./tipos-app";
import { FilaAviso } from "./FilaAviso";

/**
 * Notificaciones al equipo del local: pedidos de baja, ceras vencidas y los que
 * no vuelven. Nadie contesta solo (S14) y no hay chats en pantalla (S22).
 */
export function PantallaAvisos({ estado, local, hacer }: { estado: Estado; local: LocalId; hacer: Hacer }) {
  const abiertos = avisosAbiertos(estado, local);
  return (
    <section aria-labelledby="avisos" className="arranque max-w-5xl">
      <h2 id="avisos" className="titulo-pantalla">
        Notificaciones <span className="text-tinta-suave">({abiertos.length})</span>
      </h2>
      <p className="text-sm text-tinta-suave">Lo que decide el equipo: quién pidió la baja de promos, a quién ofrecerle un premium y a quién recontactar.</p>
      {abiertos.length === 0 ? (
        <p className="mt-6 border-t-2 border-tinta pt-4 text-tinta-suave">No hay nada pendiente. Cuando un cliente pida la baja o haya que recontactar a alguien, aparece acá.</p>
      ) : (
        <ul className="mt-5 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde">
          {abiertos.map((a) => (
            <FilaAviso key={a.id} aviso={a} estado={estado} local={local} hacer={hacer} />
          ))}
        </ul>
      )}
    </section>
  );
}
