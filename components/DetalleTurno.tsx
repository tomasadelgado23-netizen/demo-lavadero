import { useState } from "react";
import { cancelarReserva, deshacerCancelacion } from "@/lib/acciones";
import { diaConFecha, diaCortoConFecha, horaDelTurno, libres } from "@/lib/formato-agenda";
import { celdaDe, cercanasConLugar, quienesVienen, turnosConLugar } from "@/lib/semana";
import type { Estado, LocalId } from "@/lib/tipos";
import type { Hacer } from "./Demo";
import { FilaPersona, FilaSinReserva } from "./FilaPersona";
import { IconoAlerta, IconoIzquierda, IconoMas } from "./IconosAgenda";
import { PastillaTurno } from "./LecturaTurno";

/**
 * El turno elegido (S11): cuándo es, cómo está, quién viene y qué se puede
 * hacer. Cancelar no le avisa al cliente y se puede deshacer.
 */
export function DetalleTurno(props: {
  estado: Estado;
  local: LocalId;
  dia: number;
  hora: number;
  hacer: Hacer;
  reservarAca: () => void;
  elegir: (dia: number, hora: number) => void;
  volver?: () => void;
}) {
  const { estado, local, dia, hora, hacer, reservarAca, elegir, volver } = props;
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const c = celdaDe(estado, local, dia, hora);
  const personas = quienesVienen(estado, local, dia, hora);
  const paso = c.estado === "paso";
  const exceso = c.ocupados - c.cupo;

  const cancelar = (avisoId: string, nombre: string) => {
    const r = cancelarReserva(estado, local, avisoId);
    setConfirmando(null);
    if (!r.ok) return hacer((e) => e, { texto: r.error });
    hacer(() => r.estado, {
      texto: `Se canceló la reserva de ${nombre} (${diaCortoConFecha(dia)}, ${horaDelTurno(hora)}). No se le avisó.`,
      deshacer: (e) => deshacerCancelacion(e, local, avisoId),
    });
    document.getElementById("turno-elegido")?.focus();
  };

  const otros = cercanasConLugar(turnosConLugar(estado, local, dia), hora);

  return (
    <div className="flex min-h-full flex-col">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 pb-4">
        {volver ? (
          <button type="button" onClick={volver} className="col-span-full -mt-2 mb-1 inline-flex min-h-11 items-center gap-1 justify-self-start pr-2 text-sm text-tinta-suave">
            <IconoIzquierda chico />
            Volver a la agenda
          </button>
        ) : null}
        <div>
          <p className="text-[0.8125rem] text-tinta-suave">{diaConFecha(dia)}{c.ahora ? " · en curso" : ""}</p>
          <h3 id="turno-elegido" tabIndex={-1} className="mt-0.5 font-mono text-xl font-semibold tabular-nums outline-none">
            {horaDelTurno(hora)} a {horaDelTurno(hora + 1)}
          </h3>
        </div>
        <div className="grid justify-items-end gap-1 text-right">
          <PastillaTurno celda={c} />
          <p className="font-mono text-[0.8125rem] text-tinta-tenue tabular-nums">{c.ocupados}/{c.cupo} ocupados</p>
        </div>
        {c.estado === "sobrecupo" ? (
          <p className="col-span-full mt-2 flex items-start gap-2 text-[0.8125rem] text-error">
            <IconoAlerta chico />
            {exceso === 1 ? "1 auto" : `${exceso} autos`} más que los {c.cupo} lugares
            {c.sinReserva > 0 ? `, ${exceso === 1 ? "cargado" : "cargados"} sin reserva en Mostrador.` : ": se bajó el cupo con las reservas ya tomadas."}
          </p>
        ) : null}
      </header>

      <ul aria-label="Quién viene" className="border-t border-borde">
        {personas.map((p) => (
          <FilaPersona
            key={p.avisoId}
            persona={p}
            confirmando={confirmando === p.avisoId}
            pedirCancelar={(si) => setConfirmando(si ? p.avisoId : null)}
            cancelar={() => cancelar(p.avisoId, p.nombre)}
          />
        ))}
        {c.sinReserva > 0 ? <FilaSinReserva cuantos={c.sinReserva} /> : null}
        {personas.length === 0 && c.sinReserva === 0 ? (
          <li className="flex min-h-14 items-center border-b border-borde text-sm text-tinta-tenue">
            {paso ? "No vino nadie en este turno." : "Nadie reservó todavía."}
          </li>
        ) : null}
      </ul>

      <footer className="mt-auto grid gap-2 pt-4">
        {paso ? (
          <p className="text-center text-[0.8125rem] text-tinta-tenue">Este turno ya pasó: se ve quién vino, no se reserva.</p>
        ) : c.estado === "libre" ? (
          <button type="button" onClick={reservarAca} className="boton boton-fuerte w-full gap-2">
            <IconoMas />
            Reservar a mano en este turno
          </button>
        ) : (
          <>
            <p className="text-sm">
              <b className="font-medium">No entran más reservas.</b>{" "}
              <span className="text-tinta-suave">Ya tiene {c.ocupados} de {c.cupo} lugares ocupados.</span>
            </p>
            <OtrasHoras otros={otros} elegir={(h) => elegir(dia, h)} />
          </>
        )}
      </footer>
    </div>
  );
}

/** Las horas con lugar más cercanas, ese mismo día. */
export function OtrasHoras({ otros, elegir }: { otros: { hora: number; libres: number }[]; elegir: (hora: number) => void }) {
  if (otros.length === 0) return <p className="text-sm text-tinta-suave">Ese día no queda lugar en ningún turno. Probá con otro día.</p>;
  return (
    <>
      <p className="text-sm text-tinta-suave">Con lugar ese mismo día:</p>
      <div className="grid grid-cols-3 gap-2">
        {otros.map((t) => (
          <button
            key={t.hora}
            type="button"
            onClick={() => elegir(t.hora)}
            className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-hundido px-3 text-[0.8125rem] whitespace-nowrap ring-1 ring-borde-fuerte ring-inset hover:bg-hundido-hover"
          >
            <span className="font-mono tabular-nums">{horaDelTurno(t.hora)}</span>
            <span className="text-tinta-tenue">{libres(t.libres)}</span>
          </button>
        ))}
      </div>
    </>
  );
}
