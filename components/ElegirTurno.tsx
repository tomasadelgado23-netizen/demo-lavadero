import { diaCortito, diaYMes, horaDelTurno, libres } from "@/lib/formato-agenda";
import { cercanasConLugar, type DiaDeLaSemana } from "@/lib/semana";
import { OtrasHoras } from "./DetalleTurno";
import { IconoAlerta } from "./IconosAgenda";

const CHIP =
  "group relative grid min-h-11 cursor-pointer content-center rounded-lg bg-hundido px-0.5 py-[3px] text-center leading-tight ring-1 ring-borde-fuerte ring-inset hover:bg-hundido-hover has-checked:bg-tinta has-checked:text-lateral has-checked:ring-0 has-disabled:cursor-not-allowed has-disabled:bg-transparent has-disabled:text-tinta-tenue has-disabled:ring-borde has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-tinta";
const ABAJO = "text-xs text-tinta-suave group-has-checked:text-lateral group-has-disabled:text-tinta-tenue";

/**
 * Día y hora de «Reservar a mano» (S11): los de la semana que se está mirando.
 * Lo que pasó o no abre no se elige; una hora llena se puede tocar y dice por
 * qué no entra, con las horas que tienen lugar ese día.
 */
export function ElegirTurno(props: {
  semana: DiaDeLaSemana[];
  cupo: number;
  dia: number;
  hora: number | null;
  elegirDia: (dia: number) => void;
  elegirHora: (hora: number) => void;
  error?: string;
}) {
  const { semana, cupo, dia, hora, elegirDia, elegirHora, error } = props;
  const turnos = semana.find((d) => d.dia === dia)?.turnos ?? [];
  const elegido = turnos.find((t) => t.hora === hora);
  const lleno = elegido && (elegido.estado === "completo" || elegido.estado === "sobrecupo");

  return (
    <>
      <fieldset className="grid min-w-0 gap-2">
        <legend className="mb-2 text-sm font-medium">Día</legend>
        <div className="grid grid-cols-4 gap-1.5">
          {semana.map((d) => {
            const total = d.turnos.reduce((n, t) => n + (t.estado === "libre" ? t.libres : 0), 0);
            return (
              <label key={d.dia} className={CHIP}>
                <input type="radio" name="dia-reserva" className="sr-only" checked={d.dia === dia} disabled={!d.abre || d.pasado} onChange={() => elegirDia(d.dia)} />
                <span className="text-[0.8125rem] font-medium whitespace-nowrap">{diaCortito(d.dia)} {diaYMes(d.dia)}</span>
                <span className={ABAJO}>{!d.abre ? "Cerrado" : d.pasado ? "Pasó" : total === 0 ? "Lleno" : libres(total)}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset aria-describedby="error-hora" className="grid min-w-0 gap-2">
        <legend className="mb-2 text-sm font-medium">
          Hora <span className="font-normal text-tinta-tenue">· {cupo === 1 ? "1 auto" : `${cupo} autos`} por turno</span>
        </legend>
        <div className="grid grid-cols-5 gap-1.5">
          {turnos.map((t) => (
            <label key={t.hora} className={CHIP}>
              <input type="radio" name="hora-reserva" className="sr-only" checked={t.hora === hora} disabled={t.estado === "paso"} onChange={() => elegirHora(t.hora)} />
              <span className="font-mono text-[0.8125rem] font-medium tabular-nums">{horaDelTurno(t.hora)}</span>
              <span className={`${ABAJO} ${t.estado === "completo" ? "text-tinta" : t.estado === "sobrecupo" ? "text-error" : ""}`}>
                {t.estado === "paso" ? "Pasó" : t.estado === "libre" ? libres(t.libres) : "Lleno"}
              </span>
            </label>
          ))}
        </div>
        {error ? <p id="error-hora" className="font-medium text-error">{error}</p> : null}
      </fieldset>

      {lleno && elegido ? (
        <div role="alert" ref={(n) => n?.scrollIntoView({ block: "nearest" })} className="grid gap-2 rounded-[10px] bg-hundido p-3 text-sm ring-1 ring-borde-fuerte ring-inset">
          <p className="flex items-start gap-2">
            <IconoAlerta />
            <span>
              <b className="font-medium">A las {horaDelTurno(elegido.hora)} no hay lugar.</b> Ya tiene {elegido.ocupados} de {elegido.cupo} lugares ocupados.
            </span>
          </p>
          <OtrasHoras otros={cercanasConLugar(turnos, elegido.hora)} elegir={elegirHora} />
        </div>
      ) : null}
    </>
  );
}
