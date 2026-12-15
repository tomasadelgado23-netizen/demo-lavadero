import { avisarPromo, terminarPromo } from "@/lib/acciones";
import { diaCorto } from "@/lib/formato";
import { nombreLocal } from "@/lib/negocio";
import type { Cliente, LocalId, NuevaPromo, Promo } from "@/lib/tipos";
import type { Hacer } from "./Demo";

export const clientes = (n: number) => (n === 1 ? "1 cliente" : `${n} clientes`);

export const describirPromo = (p: NuevaPromo) =>
  p.tipo === "segundoAuto"
    ? `${p.descuento}% al segundo auto del día`
    : p.tipo === "cadaN"
      ? `Cada ${p.cada} lavados, uno con ${p.descuento}%`
      : `${p.descuento}% en todo el ${diaCorto(p.dia)}`;

/** Las promos del local que ya están activas: avisarles a sus clientes o terminarlas. */
export function PromosActivas(props: { promos: Promo[]; local: LocalId; hacer: Hacer; destinatarios: Cliente[] }) {
  const { promos, local, hacer, destinatarios } = props;
  return (
    <section aria-labelledby="promos-activas">
      <h2 id="promos-activas" className="text-xl font-medium">
        Promos activas <span className="text-tinta-suave">({promos.length})</span>
      </h2>
      <p className="mt-1 text-tinta-suave">
        Las de {nombreLocal(local)}: se aplican solas al cargar el auto ahí. Si dos le tocan al mismo auto, va la mejor: no se suman.
      </p>
      {promos.length === 0 ? (
        <p className="mt-4 border-t-2 border-tinta pt-4 text-tinta-suave">Ninguna. Armá una abajo.</p>
      ) : (
        <ul className="mt-4 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde">
          {promos.map((p: Promo) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              <span className="min-w-0 flex-1 font-medium">{describirPromo(p)}</span>
              <button
                type="button"
                className="boton boton-secundario whitespace-nowrap"
                onClick={() => hacer((e) => avisarPromo(e, local, p.id), { texto: `Promo en el chat de ${clientes(destinatarios.length)}.`, persona: "cliente" })}
              >
                Avisar a {clientes(destinatarios.length)}
              </button>
              <button type="button" className="boton text-tinta-suave hover:text-tinta" onClick={() => hacer((e) => terminarPromo(e, local, p.id), { texto: "Promo terminada." })}>
                Terminar
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
