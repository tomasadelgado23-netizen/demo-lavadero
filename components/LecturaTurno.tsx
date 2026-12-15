import { diaConFecha, horaDelTurno, libres } from "@/lib/formato-agenda";
import type { Celda } from "@/lib/semana";

/**
 * Una sola lectura por turno (S11): los lugares libres, «Completo»,
 * «Sobrecupo» o, si ya pasó, ocupados sobre el cupo. Nunca solo color.
 */
export function Lectura({ celda }: { celda: Celda }) {
  if (celda.estado === "paso") return <span className="font-mono tabular-nums">{celda.ocupados}/{celda.cupo}</span>;
  if (celda.estado === "completo") return <>Completo</>;
  if (celda.estado === "sobrecupo") return <>Sobrecupo</>;
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <i aria-hidden className="size-1.5 shrink-0 rounded-full bg-listo" />
      <span>
        <span className="font-mono tabular-nums">{celda.libres}</span> {celda.libres === 1 ? "libre" : "libres"}
      </span>
    </span>
  );
}

/** Lo mismo, dicho: para el lector de pantalla. */
export const lecturaDicha = (c: Celda) =>
  c.estado === "paso"
    ? `${c.ocupados} de ${c.cupo} ocupados, ya pasó`
    : c.estado === "completo"
      ? "completo"
      : c.estado === "sobrecupo"
        ? `sobrecupo, ${c.ocupados} autos para ${c.cupo} lugares`
        : libres(c.libres);

export const turnoDicho = (c: Celda) =>
  `${diaConFecha(c.dia)}, ${horaDelTurno(c.hora)}: ${lecturaDicha(c)}${c.ahora ? ", turno en curso" : ""}`;

/** El estado del turno en una pastilla, arriba del detalle. */
export function PastillaTurno({ celda }: { celda: Celda }) {
  const base = "inline-flex items-center gap-1.5 rounded-full px-2.5 text-[0.8125rem] leading-6 whitespace-nowrap";
  if (celda.estado === "libre") {
    return (
      <span className={`${base} font-medium ring-1 ring-borde-fuerte ring-inset`}>
        <i aria-hidden className="size-1.5 rounded-full bg-listo" />
        {libres(celda.libres)}
      </span>
    );
  }
  if (celda.estado === "sobrecupo") return <span className={`${base} font-medium text-error ring-1 ring-error ring-inset`}>Sobrecupo</span>;
  if (celda.estado === "completo") return <span className={`${base} bg-hundido font-medium`}>Completo</span>;
  return <span className={`${base} text-tinta-tenue ring-1 ring-borde ring-inset`}>Ya pasó</span>;
}

/** Los colores de cada estado, en la grilla y en la lista del celular. */
export function clasesDelTurno(c: Celda, elegido: boolean) {
  if (elegido) return `bg-hundido ring-2 ring-tinta ring-inset ${c.estado === "sobrecupo" ? "text-error font-medium" : "text-tinta"} ${c.estado === "completo" ? "font-medium" : ""}`;
  if (c.estado === "paso") return "bg-transparent text-tinta-tenue ring-1 ring-borde ring-inset hover:bg-superficie";
  if (c.estado === "sobrecupo") return "bg-superficie font-medium text-error ring-1 ring-error ring-inset hover:bg-hundido-hover";
  if (c.estado === "completo") return "bg-hundido font-medium ring-1 ring-borde ring-inset hover:bg-hundido-hover";
  return "bg-superficie ring-1 ring-borde ring-inset hover:bg-hundido-hover";
}
