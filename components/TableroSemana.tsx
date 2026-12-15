import { useRef, useState } from "react";
import { MINUTO, hora as horaDe, inicioDelDia } from "@/lib/formato";
import { diaConFecha, diaCortito, diaYMes, horaDelTurno, rotuloSemana } from "@/lib/formato-agenda";
import type { DiaDeLaSemana } from "@/lib/semana";
import type { Agenda } from "@/lib/tipos";
import { Lectura, clasesDelTurno, turnoDicho } from "./LecturaTurno";

type Elegido = { dia: number; hora: number } | null;
const clave = (dia: number, hora: number) => `${dia}|${hora}`;
const area = (r: number, c: number, r2 = r + 1, c2 = c + 1) => ({ gridArea: `${r} / ${c} / ${r2} / ${c2}` });

/**
 * La semana del local (S11): una columna por día (las de los días que no abre,
 * angostas), un renglón por turno y una lectura por casilla. Las flechas
 * mueven entre casillas; Enter elige.
 */
export function TableroSemana(props: { semana: DiaDeLaSemana[]; agenda: Agenda; ahora: number; elegido: Elegido; elegir: (dia: number, hora: number) => void }) {
  const { semana, agenda, ahora, elegido, elegir } = props;
  const horas = Array.from({ length: agenda.cierra - agenda.abre }, (_, i) => agenda.abre + i);
  const abiertos = semana.filter((d) => d.abre);
  const primero = abiertos[0] && horas.length ? clave(abiertos[0].dia, horas[0]) : "";
  const enLaSemana = elegido && abiertos.some((d) => d.dia === elegido.dia) ? clave(elegido.dia, elegido.hora) : null;
  const [foco, setFoco] = useState<string | null>(null);
  const conFoco = foco && abiertos.some((d) => foco.startsWith(`${d.dia}|`)) ? foco : (enLaSemana ?? primero);
  const grilla = useRef<HTMLDivElement>(null);

  const mover = (evento: React.KeyboardEvent) => {
    const [dia, hora] = conFoco.split("|").map(Number);
    let d = abiertos.findIndex((x) => x.dia === dia);
    let h = horas.indexOf(hora);
    const k = evento.key;
    if (k === "ArrowRight") d = Math.min(abiertos.length - 1, d + 1);
    else if (k === "ArrowLeft") d = Math.max(0, d - 1);
    else if (k === "ArrowDown") h = Math.min(horas.length - 1, h + 1);
    else if (k === "ArrowUp") h = Math.max(0, h - 1);
    else if (k === "Home") d = 0;
    else if (k === "End") d = abiertos.length - 1;
    else return;
    evento.preventDefault();
    const nueva = clave(abiertos[d].dia, horas[h]);
    setFoco(nueva);
    grilla.current?.querySelector<HTMLButtonElement>(`[data-celda="${nueva}"]`)?.focus();
  };

  const hoy = semana.findIndex((d) => d.hoy);
  const filaAhora = hoy >= 0 && semana[hoy].abre ? horas.indexOf(Math.floor((ahora - inicioDelDia(ahora)) / (60 * MINUTO))) : -1;

  return (
    <>
      <p className="sr-only" id="semana-rotulo">
        Ocupación por turno de 1 hora, {rotuloSemana(abiertos.map((d) => d.dia))}. Cada turno tiene {agenda.cupo} lugares. Con las flechas se pasa de un turno a otro.
      </p>
      <div
        ref={grilla}
        role="grid"
        aria-labelledby="semana-rotulo"
        onKeyDown={mover}
        className="relative col-start-1 row-start-1 grid min-h-0 gap-x-2 gap-y-1.5 text-[0.8125rem]"
        style={{
          gridTemplateColumns: `3rem ${semana.map((d) => (d.abre ? "minmax(0,1fr)" : "3.5rem")).join(" ")}`,
          gridTemplateRows: `2.25rem repeat(${horas.length}, minmax(1.5rem, 1fr))`,
        }}
      >
        {hoy >= 0 ? (
          <div aria-hidden className="pointer-events-none z-0 -mx-[5px] -my-1 rounded-[10px] bg-superficie ring-1 ring-borde-fuerte ring-inset" style={area(1, hoy + 2, -1)} />
        ) : null}
        <div role="row" className="contents">
          <span role="columnheader" className="sr-only" style={area(1, 1)}>Hora</span>
          {semana.map((d, i) => (
            <span
              key={d.dia}
              role="columnheader"
              style={area(1, i + 2)}
              className={`relative z-1 grid content-center justify-items-center leading-tight ${d.hoy ? "font-semibold text-tinta" : d.pasado || !d.abre ? "text-tinta-tenue" : "font-medium text-tinta-suave"}`}
            >
              <span>{d.hoy ? <>Hoy<span className="sr-only"> {diaConFecha(d.dia)}</span></> : diaCortito(d.dia)}</span>
              <span className={`font-mono text-xs font-normal tabular-nums ${d.hoy ? "text-tinta" : "text-tinta-tenue"}`}>{diaYMes(d.dia)}</span>
            </span>
          ))}
        </div>
        {horas.map((h, r) => (
          <div key={h} role="row" className="contents">
            <span role="rowheader" style={area(r + 2, 1)} className="grid items-center justify-items-end pr-1 font-mono text-xs text-tinta-tenue tabular-nums">
              {horaDelTurno(h)}
            </span>
            {semana.map((d, i) => {
              if (!d.abre) {
                return r === 0 ? (
                  <span key={d.dia} role="gridcell" aria-rowspan={horas.length} style={area(2, i + 2, horas.length + 2)} className="grid content-start justify-items-center rounded-lg bg-lateral pt-3 text-tinta-tenue ring-1 ring-borde ring-inset">
                    cerrado
                  </span>
                ) : null;
              }
              const c = d.turnos[r];
              const k = clave(d.dia, h);
              return (
                <div key={k} role="gridcell" style={area(r + 2, i + 2)} className="relative z-1 grid min-w-0">
                  <button
                    type="button"
                    data-celda={k}
                    tabIndex={k === conFoco ? 0 : -1}
                    aria-pressed={k === enLaSemana}
                    aria-label={turnoDicho(c)}
                    onFocus={() => setFoco(k)}
                    onClick={() => elegir(d.dia, h)}
                    className={`flex size-full min-h-0 items-center overflow-hidden rounded-lg px-3 text-left whitespace-nowrap transition-colors ${clasesDelTurno(c, k === enLaSemana)}`}
                  >
                    <Lectura celda={c} />
                  </button>
                </div>
              );
            })}
          </div>
        ))}
        {filaAhora >= 0 ? (
          // Entre el turno anterior y el de ahora, como en el artboard: no tapa ninguna lectura.
          <div aria-hidden className="pointer-events-none relative z-2 -mt-1 h-0.5 self-start rounded-full bg-tinta" style={area(filaAhora + 2, 1, filaAhora + 3, -1)}>
            <span className="absolute -top-2 left-0 bg-fondo pr-1.5 text-xs leading-4 font-medium text-tinta">ahora</span>
          </div>
        ) : null}
      </div>
      <p aria-hidden className="col-start-1 row-start-2 flex flex-wrap items-center gap-x-6 gap-y-1 pl-14 text-xs leading-4 text-tinta-tenue">
        <span className="inline-flex items-center gap-2"><i className="grid h-3 w-4 place-items-center rounded-[3px] bg-superficie ring-1 ring-borde ring-inset"><i className="size-1.5 rounded-full bg-listo" /></i>Lugares libres</span>
        <span className="inline-flex items-center gap-2"><i className="h-3 w-4 rounded-[3px] bg-hundido ring-1 ring-borde-fuerte ring-inset" />Completo</span>
        <span className="inline-flex items-center gap-2"><i className="h-3 w-4 rounded-[3px] ring-1 ring-error ring-inset" />Sobrecupo</span>
        <span className="inline-flex items-center gap-2"><i className="h-3 w-4 rounded-[3px] ring-1 ring-borde ring-inset" /><span><span className="font-mono">2/{agenda.cupo}</span> ya pasó: ocupados de {agenda.cupo}</span></span>
        {filaAhora >= 0 ? <span className="inline-flex items-center gap-2"><i className="h-0.5 w-4 rounded-full bg-tinta" />Ahora, {horaDe(ahora)}</span> : null}
      </p>
    </>
  );
}
