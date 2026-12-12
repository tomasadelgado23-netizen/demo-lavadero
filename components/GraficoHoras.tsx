// Fuera de la demo por ahora (decisión de Tomás, 2026-12-10): Caja no lo muestra.
import { autosPorHora } from "@/lib/consultas";
import { ABRE, CIERRA, LOCALES, nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { COLOR_LOCAL } from "./Cabecera";

const ANCHO = 480;
const IZQ = 28;
const DER = 468;
const BASE = 200;
const TOPE = 24;

/** Autos terminados por hora en cada local. El Local 1 lleva el acento; el 2, gris. */
export function GraficoHoras({ estado }: { estado: Estado }) {
  const series = LOCALES.map((local) => ({ local, horas: autosPorHora(estado, local) }));
  const desde = ABRE / 60;
  const hasta = Math.max(CIERRA / 60 - 1, ...series.flatMap((s) => s.horas.map((h) => h.hora)));
  const maximo = Math.max(3, ...series.flatMap((s) => s.horas.map((h) => h.autos)));
  const paso = maximo > 6 ? 2 : 1;
  const marcas = Array.from({ length: Math.floor(maximo / paso) + 1 }, (_, i) => i * paso);

  const x = (h: number) => IZQ + ((h - desde) / Math.max(1, hasta - desde)) * (DER - IZQ);
  const y = (n: number) => BASE - (n / maximo) * (BASE - TOPE);
  const horas = Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i).filter((h) => (h - desde) % 2 === 0);

  const describir = series
    .map((s) => `${nombreLocal(s.local)}: ${s.horas.reduce((t, h) => t + h.autos, 0)} autos`)
    .join("; ");

  return (
    <section aria-labelledby="por-hora" className="rounded-2xl bg-superficie px-6 py-5 ring-1 ring-borde ring-inset">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 id="por-hora" className="mr-auto font-medium">Autos por hora</h2>
        {LOCALES.map((l) => (
          <span key={l} className="flex items-center gap-1.5 text-[0.8125rem] text-tinta-suave">
            <span aria-hidden className="h-0.5 w-3" style={{ background: COLOR_LOCAL[l] }} />
            {nombreLocal(l)}
          </span>
        ))}
      </div>
      <svg
        role="img"
        aria-label={`Autos terminados por hora desde las ${desde}. ${describir}`}
        viewBox={`0 0 ${ANCHO} 232`}
        className="mt-3 h-auto w-full font-mono"
      >
        <g stroke="var(--borde)">
          {marcas.map((m) => (
            <line key={m} x1={IZQ} x2={DER} y1={y(m)} y2={y(m)} />
          ))}
        </g>
        <g fill="var(--tinta-tenue)" fontSize="11" textAnchor="end">
          {marcas.map((m) => (
            <text key={m} x={IZQ - 10} y={y(m) + 4}>{m}</text>
          ))}
        </g>
        <g fill="var(--tinta-tenue)" fontSize="11" textAnchor="middle">
          {horas.map((h) => (
            <text key={h} x={x(h)} y={224}>{h}</text>
          ))}
        </g>
        {series.toReversed().map((s) => (
          <Linea key={s.local} local={s.local} puntos={s.horas.map((h) => `${x(h.hora)},${y(h.autos)}`)} />
        ))}
      </svg>
    </section>
  );
}

function Linea({ local, puntos }: { local: LocalId; puntos: string[] }) {
  const ultimo = puntos.at(-1)?.split(",").map(Number);
  return (
    <g>
      <polyline
        fill="none"
        stroke={COLOR_LOCAL[local]}
        strokeWidth={local === 1 ? 2 : 1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        points={puntos.join(" ")}
      />
      {/* La hora en curso: hasta acá llegó el día. */}
      {ultimo ? <circle cx={ultimo[0]} cy={ultimo[1]} r={3.5} fill={COLOR_LOCAL[local]} /> : null}
    </g>
  );
}
