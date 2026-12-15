import type { Persona } from "@/lib/semana";
import { Chapa } from "./Chapa";
import { IconoAuto } from "./Iconos";
import { IconoCheck, IconoReloj, IconoX } from "./IconosAgenda";

const FILA = "grid grid-cols-[minmax(0,1fr)_5.25rem_4.75rem] items-center gap-x-3 border-b border-borde py-2 min-h-14";

/** Llegó (verde), falta o no vino (rojo): con ícono y con texto, nunca solo color. */
export function EstadoPersona({ estado }: { estado: Persona["estado"] }) {
  if (estado === "llego") return <span className="inline-flex items-center gap-1 text-[0.8125rem] whitespace-nowrap text-listo"><IconoCheck chico />Llegó</span>;
  if (estado === "noVino") return <span className="inline-flex items-center gap-1 text-[0.8125rem] whitespace-nowrap text-error"><IconoX chico />No vino</span>;
  return <span className="inline-flex items-center gap-1 text-[0.8125rem] whitespace-nowrap text-tinta-suave"><IconoReloj chico />Falta</span>;
}

/**
 * Una persona del turno: nombre y teléfono, la patente y si llegó. «Cancelar»
 * solo en las que están por venir, y pide confirmar antes.
 */
export function FilaPersona(props: { persona: Persona; confirmando: boolean; pedirCancelar: (si: boolean) => void; cancelar: () => void }) {
  const { persona: p, confirmando, pedirCancelar, cancelar } = props;
  const nombre = p.nombre.split(" ")[0];
  return (
    <li className={FILA}>
      <div className="grid min-w-0 leading-snug">
        <b className="truncate text-sm font-medium">{p.nombre}</b>
        <span className="truncate text-xs text-tinta-tenue">
          <span className="font-mono tabular-nums">{p.telefono}</span>
          {p.aMano ? " · a mano" : ""}
        </span>
      </div>
      <Chapa patente={p.patente} mini />
      <div className="grid justify-items-end gap-0.5">
        <EstadoPersona estado={p.estado} />
        {p.cancelable && !confirmando ? (
          <button
            type="button"
            data-cancelar={p.avisoId}
            onClick={() => pedirCancelar(true)}
            aria-label={`Cancelar la reserva de ${p.nombre}`}
            className="min-h-6 rounded text-[0.8125rem] text-tinta-suave underline decoration-borde-fuerte underline-offset-3 hover:text-error hover:decoration-error"
          >
            Cancelar
          </button>
        ) : null}
      </div>
      {confirmando ? (
        <div role="group" aria-label="Confirmar" className="col-span-full mt-2 flex flex-wrap items-center gap-2 rounded-[10px] bg-hundido px-3 py-2 text-[0.8125rem]">
          <span className="basis-full">¿Cancelás la reserva de {nombre}? No le avisa por WhatsApp.</span>
          <button type="button" data-si autoFocus onClick={cancelar} className="min-h-9 rounded-lg px-3 text-sm font-medium text-error ring-1 ring-error ring-inset">
            Sí, cancelar
          </button>
          <button type="button" onClick={() => pedirCancelar(false)} className="min-h-9 rounded-lg px-3 text-sm font-medium ring-1 ring-borde-fuerte ring-inset">
            No
          </button>
        </div>
      ) : null}
    </li>
  );
}

/** Los que entraron sin reserva en ese turno: no tienen nombre en la agenda, se cargaron en Mostrador. */
export function FilaSinReserva({ cuantos }: { cuantos: number }) {
  return (
    <li className={FILA}>
      <div className="grid min-w-0 leading-snug">
        <b className="text-sm font-medium">{cuantos === 1 ? "1 auto sin reserva" : `${cuantos} autos sin reserva`}</b>
        <span className="text-xs text-tinta-tenue">{cuantos === 1 ? "cargado" : "cargados"} en Mostrador</span>
      </div>
      <span className="grid w-21 place-items-center text-tinta-tenue">
        <IconoAuto />
      </span>
      <div className="grid justify-items-end"><EstadoPersona estado="llego" /></div>
    </li>
  );
}
