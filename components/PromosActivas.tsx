import { useState, type MouseEvent } from "react";
import { textoParaTodos } from "@/lib/acciones/promos";
import { diaCorto } from "@/lib/formato";
import { enlaceParaElegir } from "@/lib/telefono";
import { nombreLocal } from "@/lib/negocio";
import type { Cliente, Estado, LocalId, NuevaPromo, Promo } from "@/lib/tipos";
import { toques } from "@/lib/toques";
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

/** Los nombres que se ven antes de mandar; el resto, con «Ver más». */
const A_LA_VISTA = 5;
const TANDA = 50;

const nombres = (gente: Cliente[], cuantos: number) => {
  const faltan = gente.length - cuantos;
  return `${gente.slice(0, cuantos).map((c) => c.nombre ?? c.telefono).join(", ")}${faltan > 0 ? ` y ${faltan} más` : ""}`;
};

/** A quiénes les va a llegar, antes de mandar (QA total, S17). */
export function AQuienes({ gente }: { gente: Cliente[] }) {
  const [cuantos, setCuantos] = useState(A_LA_VISTA);
  if (gente.length === 0) return null;
  return (
    <div className="text-tinta-suave wrap-anywhere">
      {nombres(gente, cuantos)}
      {gente.length > cuantos ? (
        <button type="button" onClick={() => setCuantos(cuantos + TANDA)} aria-label="Ver más, a quiénes les llega" className="boton -my-2 hover:text-tinta">
          Ver más
        </button>
      ) : null}
    </div>
  );
}

/** Las promos del local que ya están activas: avisarles a sus clientes o terminarlas. */
export function PromosActivas(props: { estado: Estado; promos: Promo[]; local: LocalId; hacer: Hacer; destinatarios: Cliente[] }) {
  const { estado, promos, local, hacer, destinatarios } = props;
  if (promos.length === 0) return null;
  /** Al terminar una, sube la de abajo: el segundo toque no cuenta (QA total, S13). */
  const terminar = (ev: MouseEvent, p: Promo) => {
    if (toques.accion(ev.timeStamp)) hacer({ tipo: "terminarPromo", datos: { local, promoId: p.id } }, { texto: "Promo terminada." });
  };
  const mandar = (ev: MouseEvent, p: Promo) => {
    if (toques.accion(ev.timeStamp)) hacer({ tipo: "avisarPromo", datos: { local, promoId: p.id } }, paraTodos(destinatarios.length, textoParaTodos(estado, local, p.id)));
  };
  return (
    <section aria-labelledby="promos-activas">
      <h3
        id="promos-activas"
        className="text-lg font-medium"
        title={`Las de ${nombreLocal(estado, local)}: se aplican solas al cargar el vehículo. Si dos le tocan al mismo auto, va la mejor: no se suman`}
      >
        Promos activas
      </h3>
      <ul className="mt-1 divide-y divide-borde">
        {promos.map((p: Promo) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-2 gap-y-2 py-2.5">
            <span className="min-w-0 flex-1 basis-56 tabular-nums">{describirPromo(p)}</span>
            <button type="button" className="boton text-tinta-suave hover:text-tinta" onClick={(ev) => terminar(ev, p)}>
              Terminar
            </button>
            <button
              type="button"
              className="boton boton-secundario disabled:opacity-40"
              disabled={destinatarios.length === 0}
              title={nombres(destinatarios, A_LA_VISTA) || undefined}
              onClick={(ev) => mandar(ev, p)}
            >
              Avisar a {clientes(destinatarios.length)}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
