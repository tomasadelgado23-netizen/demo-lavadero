import { avisosAbiertos } from "@/lib/consultas";
import type { Estado, LocalId } from "@/lib/tipos";
import type { Hacer } from "./tipos-app";
import { FilaAviso } from "./FilaAviso";

/**
 * Avisos al equipo del local: pedidos de baja, ceras vencidas y los que
 * no vuelven. Nadie contesta solo (S14) y no hay chats en pantalla (S22).
 */
export function PantallaAvisos({ estado, local, hacer }: { estado: Estado; local: LocalId; hacer: Hacer }) {
  const abiertos = avisosAbiertos(estado, local);
  return (
    <section aria-labelledby="avisos" className="arranque mx-auto max-w-[90rem]">
      <h1 id="avisos" className="titulo-pantalla mb-4">
        Avisos
      </h1>
      {abiertos.length === 0 ? (
        <p className="text-tinta-suave">No hay avisos.</p>
      ) : (
        <ul className="grid gap-1">
          {abiertos.map((a) => (
            <FilaAviso key={a.id} aviso={a} estado={estado} local={local} hacer={hacer} />
          ))}
        </ul>
      )}
    </section>
  );
}
