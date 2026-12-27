import { textoParaTodos } from "@/lib/acciones/promos";
import { diaCorto } from "@/lib/formato";
import { enlaceParaElegir } from "@/lib/telefono";
import { nombreLocal } from "@/lib/negocio";
import type { Cliente, Estado, LocalId, NuevaPromo, Promo } from "@/lib/tipos";
import type { Hacer } from "./tipos-app";

export const clientes = (n: number) => (n === 1 ? "1 cliente" : `${n} clientes`);

/**
 * Lo que va a muchos se manda desde el teléfono, de una vez (S7): la
 * confirmación abre WhatsApp con el mismo texto para todos, para elegir a
 * quién (por ejemplo, una lista de difusión).
 */
export const paraTodos = (n: number, texto: string | null) => ({
  texto: `Anotado para ${clientes(n)}. Mandalo desde WhatsApp, por ejemplo a una lista de difusión.`,
  enlace: texto === null ? null : enlaceParaElegir(texto),
});

export const describirPromo = (p: NuevaPromo) =>
  p.tipo === "segundoAuto"
    ? `${p.descuento}% al segundo auto del día`
    : p.tipo === "cadaN"
      ? `Cada ${p.cada} lavados, uno con ${p.descuento}%`
      : `${p.descuento}% en todo el ${diaCorto(p.dia)}`;

/** Las promos del local que ya están activas: avisarles a sus clientes o terminarlas. */
export function PromosActivas(props: { estado: Estado; promos: Promo[]; local: LocalId; hacer: Hacer; destinatarios: Cliente[] }) {
  const { estado, promos, local, hacer, destinatarios } = props;
  if (promos.length === 0) return null;
  return (
    <section aria-labelledby="promos-activas">
      <h3
        id="promos-activas"
        className="text-lg font-medium"
        title={`Las de ${nombreLocal(estado, local)}: se aplican solas al cargar el auto. Si dos le tocan al mismo auto, va la mejor: no se suman`}
      >
        Promos activas
      </h3>
      <ul className="mt-1 divide-y divide-borde">
        {promos.map((p: Promo) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-2 gap-y-2 py-2.5">
            <span className="min-w-0 flex-1 basis-56 tabular-nums">{describirPromo(p)}</span>
            <button type="button" className="boton text-tinta-suave hover:text-tinta" onClick={() => hacer({ tipo: "terminarPromo", datos: { local, promoId: p.id } }, { texto: "Promo terminada." })}>
              Terminar
            </button>
            <button
              type="button"
              className="boton boton-secundario"
              onClick={() => hacer({ tipo: "avisarPromo", datos: { local, promoId: p.id } }, paraTodos(destinatarios.length, textoParaTodos(estado, local, p.id)))}
            >
              Avisar a {clientes(destinatarios.length)}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
