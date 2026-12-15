import { agendaDelDia, type Turno } from "@/lib/agenda";
import { MINUTO, inicioDelDia } from "@/lib/formato";
import { nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";

const TARJETA = "rounded-2xl bg-superficie shadow-[0_0_0_1px_var(--borde)]";
const HORA = 60 * MINUTO;

/** «10:00» */
const inicio = (hora: number) => `${String(hora).padStart(2, "0")}:00`;

/**
 * La agenda del local para hoy (S2), turno por turno: cuántos lugares están
 * ocupados y quién reservó, si ya llegó o falta. Los turnos que pasaron van
 * plegados, para que la lista no tape lo de ahora.
 */
export function AgendaDeHoy({ estado, local, verSemana }: { estado: Estado; local: LocalId; verSemana?: () => void }) {
  const hoy = inicioDelDia(estado.ahora);
  const turnos = agendaDelDia(estado, local, hoy);
  const { cupo } = estado.locales[local].agenda;
  const pasados = turnos.filter((t) => hoy + (t.hora + 1) * HORA <= estado.ahora);
  const quedan = turnos.filter((t) => hoy + (t.hora + 1) * HORA > estado.ahora);

  return (
    <section aria-labelledby="agenda-hoy">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-2.5">
        <h2 id="agenda-hoy" className="flex flex-wrap items-baseline gap-x-2.5 text-2xl">
          Agenda de hoy
          <span className="font-sans text-base font-normal text-tinta-tenue">
            {cupo === 1 ? "1 auto" : `${cupo} autos`} por turno de 1 hora
          </span>
        </h2>
        {/* La semana entera, con quien viene y «Reservar a mano», en Agenda (S11). */}
        {verSemana ? (
          <button type="button" onClick={verSemana} className="ml-auto min-h-11 text-tinta-suave underline decoration-borde-fuerte underline-offset-3 hover:text-tinta lg:min-h-6">
            Ver la semana
          </button>
        ) : null}
      </div>
      {turnos.length === 0 ? (
        <p className="text-tinta-suave">Hoy {nombreLocal(local)} no abre. Se cambia en Ajustes → Agenda.</p>
      ) : (
        <div className={`${TARJETA} px-5`}>
          {quedan.length === 0 ? (
            <p className="py-3 text-tinta-suave">Ya pasó el último turno de hoy.</p>
          ) : (
            <ul className="divide-y divide-borde">
              {quedan.map((t) => (
                <FilaTurno key={t.hora} turno={t} paso={false} ahora={hoy + t.hora * HORA <= estado.ahora} />
              ))}
            </ul>
          )}
          {pasados.length > 0 ? (
            <details className="border-t border-borde py-2.5">
              <summary className="cursor-pointer text-sm text-tinta-suave">
                {pasados.length === 1 ? "1 turno que ya pasó" : `${pasados.length} turnos que ya pasaron`}
              </summary>
              <ul className="mt-1 divide-y divide-borde">
                {pasados.map((t) => (
                  <FilaTurno key={t.hora} turno={t} paso ahora={false} />
                ))}
              </ul>
            </details>
          ) : null}
        </div>
      )}
    </section>
  );
}

/** «10:00 · 2/3», quién reservó y cuántos vinieron sin reserva. */
function FilaTurno({ turno, paso, ahora }: { turno: Turno; paso: boolean; ahora: boolean }) {
  const lleno = turno.ocupados >= turno.cupo;
  const sinReserva = turno.sinReserva === 1 ? "1 sin reserva" : `${turno.sinReserva} sin reserva`;
  return (
    <li className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2">
      <span className="font-mono tabular-nums">{inicio(turno.hora)}</span>
      <span className={`tabular-nums ${lleno && !paso ? "font-medium" : "text-tinta-suave"}`}>
        {turno.ocupados}/{turno.cupo}
      </span>
      {lleno && !paso ? (
        <span className="rounded-full bg-ambar-suave px-2 text-sm text-ambar-texto">{turno.ocupados > turno.cupo ? "Sobrecupo" : "Completo"}</span>
      ) : null}
      {ahora ? <span className="text-sm text-tinta-tenue">ahora</span> : null}
      <span className="min-w-0 flex-1 basis-48 text-sm text-tinta-suave">
        {[
          ...turno.reservas.map((r) => `${r.nombre} · ${r.llego ? "llegó" : paso ? "no vino" : "falta"}`),
          ...(turno.sinReserva > 0 ? [sinReserva] : []),
        ].join(", ") || (paso ? "" : "Libre")}
      </span>
    </li>
  );
}
