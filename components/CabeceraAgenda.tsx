import { diasCerrados, rotuloSemana, semanaRelativa } from "@/lib/formato-agenda";
import { nombreLocal } from "@/lib/negocio";
import type { DiaDeLaSemana } from "@/lib/semana";
import type { Agenda, LocalId } from "@/lib/tipos";
import { IconoDerecha, IconoIzquierda, IconoMas } from "./IconosAgenda";

const FLECHA = "grid size-10 shrink-0 place-items-center rounded-lg bg-hundido ring-1 ring-borde-fuerte ring-inset transition-colors hover:bg-hundido-hover";

/** Título y agenda del local a la izquierda; la semana, «Hoy» y «Reservar a mano» a la derecha (S11). */
export function CabeceraAgenda(props: {
  local: LocalId;
  agenda: Agenda;
  semana: DiaDeLaSemana[];
  lunesDeHoy: number;
  moverSemana: (n: number) => void;
  irAHoy: () => void;
  reservar: () => void;
}) {
  const { local, agenda, semana, lunesDeHoy, moverSemana, irAHoy, reservar } = props;
  const abiertos = semana.filter((d) => d.abre).map((d) => d.dia);
  return (
    <header className="flex min-h-12 items-center gap-6">
      <div className="grid min-w-0">
        <h2 className="text-2xl leading-tight">Agenda</h2>
        <p className="truncate text-[0.8125rem] text-tinta-suave">
          {nombreLocal(local)} · {agenda.cupo === 1 ? "1 auto" : `${agenda.cupo} autos`} por turno de 1 hora · de {agenda.abre} a {agenda.cierra}, {diasCerrados(agenda.cerrados)}
        </p>
      </div>
      <div className="ml-auto flex items-center gap-2">
        <button type="button" onClick={() => moverSemana(-1)} aria-label="Semana anterior" className={FLECHA}>
          <IconoIzquierda />
        </button>
        <p aria-live="polite" className="grid min-w-62 text-center text-sm leading-tight">
          <b className="font-medium">{rotuloSemana(abiertos.length ? abiertos : [semana[0].dia, semana[6].dia])}</b>
          <span className="min-h-4 text-xs text-tinta-tenue">{semanaRelativa(semana[0].dia, lunesDeHoy)}</span>
        </p>
        <button type="button" onClick={() => moverSemana(1)} aria-label="Semana siguiente" className={FLECHA}>
          <IconoDerecha />
        </button>
        <button type="button" onClick={irAHoy} className="boton boton-secundario min-h-10! px-3.5! text-sm">Hoy</button>
        <span aria-hidden className="mx-2 h-6 w-px bg-borde-fuerte" />
        <button type="button" onClick={reservar} className="boton boton-fuerte min-h-10! gap-2 px-3.5! text-sm whitespace-nowrap">
          <IconoMas />
          Reservar a mano
        </button>
      </div>
    </header>
  );
}
