import { hora as horaDe } from "@/lib/formato";
import { diaConFecha, horaDelTurno } from "@/lib/formato-agenda";
import { turnosDelDia, type Celda } from "@/lib/semana";
import type { Estado, LocalId } from "@/lib/tipos";
import { IconoDerecha, IconoIzquierda, IconoMas } from "./IconosAgenda";
import { Lectura, clasesDelTurno, turnoDicho } from "./LecturaTurno";

const FLECHA = "grid size-11 shrink-0 place-items-center rounded-lg bg-hundido ring-1 ring-borde-fuerte ring-inset hover:bg-hundido-hover";

/**
 * La agenda en el celular (S11): un día por vez, con flechas. Los turnos que
 * ya pasaron van plegados; tocar uno abre quién viene.
 */
export function DiaMovil(props: {
  estado: Estado;
  local: LocalId;
  dia: number;
  esHoy: boolean;
  moverDia: (n: number) => void;
  irAHoy: () => void;
  abrir: (hora: number) => void;
  reservar: () => void;
}) {
  const { estado, local, dia, esHoy, moverDia, irAHoy, abrir, reservar } = props;
  const turnos = turnosDelDia(estado, local, dia);
  const pasados = turnos.filter((t) => t.estado === "paso");
  const quedan = turnos.filter((t) => t.estado !== "paso");
  const { cupo } = estado.locales[local].agenda;

  const lista = (ts: Celda[]) => (
    <ul className="grid gap-2">
      {ts.map((t) => (
        <li key={t.hora} className="grid gap-2">
          {t.ahora ? (
            <p aria-hidden className="-mb-0.5 flex items-center gap-2 text-xs font-medium after:h-0.5 after:flex-1 after:rounded-full after:bg-tinta">
              ahora · {horaDe(estado.ahora)}
            </p>
          ) : null}
          <button
            type="button"
            data-turno={t.hora}
            onClick={() => abrir(t.hora)}
            aria-label={`${turnoDicho(t)}. Ver quién viene`}
            className={`grid min-h-12 w-full grid-cols-[3.5rem_minmax(0,1fr)_1.125rem] items-center gap-2 rounded-lg px-3 text-left text-sm transition-colors ${clasesDelTurno(t, false)}`}
          >
            <span className={`font-mono text-[0.8125rem] tabular-nums ${t.estado === "paso" ? "text-tinta-tenue" : "text-tinta-suave"}`}>{horaDelTurno(t.hora)}</span>
            <span><Lectura celda={t} /></span>
            <span className="text-tinta-tenue"><IconoDerecha /></span>
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="flex min-h-full flex-col gap-y-0 [&>ul]:mb-4 [&>details+ul]:mb-4">
      <h2 className="mb-2 text-[1.375rem]">
        Agenda <span className="font-sans text-sm font-normal text-tinta-suave">· {cupo} por turno</span>
      </h2>
      <div className="mb-4 flex items-center gap-2">
        <button type="button" onClick={() => moverDia(-1)} aria-label="Día anterior" className={FLECHA}><IconoIzquierda /></button>
        <p aria-live="polite" className="grid flex-1 justify-items-center gap-0.5 text-center leading-tight">
          <b className="text-[1.0625rem] font-semibold">{diaConFecha(dia)}</b>
          {esHoy ? (
            <span className="rounded-full px-2 text-xs leading-5 font-medium ring-1 ring-borde-fuerte ring-inset">Hoy</span>
          ) : (
            <button type="button" onClick={irAHoy} className="min-h-6 text-sm underline decoration-borde-fuerte underline-offset-3">Ir a hoy</button>
          )}
        </p>
        <button type="button" onClick={() => moverDia(1)} aria-label="Día siguiente" className={FLECHA}><IconoDerecha /></button>
      </div>

      {turnos.length === 0 ? (
        <p className="rounded-lg bg-lateral p-4 text-sm text-tinta-suave ring-1 ring-borde ring-inset">
          {diaConFecha(dia)} · cerrado. Los días y el horario se cambian en Ajustes → Agenda.
        </p>
      ) : pasados.length > 0 && quedan.length > 0 ? (
        <>
          <details className="mb-2 [&[open]>summary]:mb-2">
            <summary className="flex min-h-11 cursor-pointer items-center text-sm text-tinta-suave">
              {pasados.length === 1 ? "1 turno que ya pasó" : `${pasados.length} turnos que ya pasaron`}
            </summary>
            {lista(pasados)}
          </details>
          {lista(quedan)}
        </>
      ) : (
        lista(turnos)
      )}

      <div className="sticky -bottom-5 -mx-4 -mb-5 mt-auto border-t border-borde bg-fondo px-4 py-2">
        <button type="button" onClick={reservar} className="boton boton-fuerte w-full gap-2">
          <IconoMas />
          Reservar a mano
        </button>
      </div>
    </div>
  );
}
