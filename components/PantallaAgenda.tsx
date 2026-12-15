import { useState } from "react";
import { DIA, MINUTO, inicioDelDia } from "@/lib/formato";
import { lunesDe, semanaDe } from "@/lib/semana";
import type { Estado, LocalId } from "@/lib/tipos";
import { CabeceraAgenda } from "./CabeceraAgenda";
import type { Hacer } from "./Demo";
import { DetalleTurno } from "./DetalleTurno";
import { DiaMovil } from "./DiaMovil";
import { ReservarAMano } from "./ReservarAMano";
import { TableroSemana } from "./TableroSemana";
import { useEsEscritorio } from "./usarEscritorio";

type Turno = { dia: number; hora: number };
/** Lo que muestra el panel (o, en el celular, la pantalla): el turno elegido o el formulario. */
type Vista = { tipo: "turno"; turno: Turno | null } | { tipo: "reservar"; dia: number; hora: number | null; volverA: Turno | null };

/** El turno de ahora, si el local está abierto: es el que se ve al entrar. */
function turnoDeAhora(e: Estado, local: LocalId): Turno | null {
  const { abre, cierra, cerrados } = e.locales[local].agenda;
  const dia = inicioDelDia(e.ahora);
  const hora = Math.floor((e.ahora - dia) / (60 * MINUTO));
  return !cerrados.includes(new Date(dia).getUTCDay()) && hora >= abre && hora < cierra ? { dia, hora } : null;
}

/**
 * Agenda (S11): la semana del local elegido, con quién viene a cada turno,
 * «Reservar a mano» y cancelar. En la computadora, la grilla y un panel al
 * costado; en el celular, un día por vez y el turno en su propia pantalla.
 */
export function PantallaAgenda({ estado, local, hacer }: { estado: Estado; local: LocalId; hacer: Hacer }) {
  const escritorio = useEsEscritorio();
  const hoy = inicioDelDia(estado.ahora);
  const [lunes, setLunes] = useState(() => lunesDe(estado.ahora));
  const [dia, setDia] = useState(hoy);
  const [vista, setVista] = useState<Vista>(() => ({ tipo: "turno", turno: escritorio ? turnoDeAhora(estado, local) : null }));
  const agenda = estado.locales[local].agenda;
  // En el celular la semana es la del día que se mira.
  const semana = semanaDe(estado, local, escritorio ? lunes : lunesDe(dia));

  const enfocar = (selector: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(selector)?.focus());
  const elegir = (d: number, hora: number) => {
    setLunes(lunesDe(d));
    setDia(d);
    setVista({ tipo: "turno", turno: { dia: d, hora } });
    enfocar(escritorio ? `[data-celda="${d}|${hora}"]` : "#turno-elegido");
  };
  const reservar = (d: number, hora: number | null) => {
    setVista({ tipo: "reservar", dia: d, hora, volverA: vista.tipo === "turno" ? vista.turno : null });
    enfocar("#reservar-titulo");
  };
  const cerrarFormulario = () => {
    const volverA = vista.tipo === "reservar" ? vista.volverA : null;
    setVista({ tipo: "turno", turno: escritorio ? volverA : null });
    if (!escritorio) enfocar(volverA ? `[data-turno="${volverA.hora}"]` : "body");
  };
  const elegido = vista.tipo === "turno" && vista.turno && (!escritorio || lunesDe(vista.turno.dia) === lunes) ? vista.turno : null;

  const contenido =
    vista.tipo === "reservar" ? (
      <ReservarAMano
        key={`${vista.dia}-${vista.hora}`}
        estado={estado}
        local={local}
        semana={semanaDe(estado, local, lunesDe(vista.dia))}
        inicial={vista}
        hacer={hacer}
        cerrar={cerrarFormulario}
        reservado={elegir}
        enHoja={!escritorio}
      />
    ) : elegido ? (
      <DetalleTurno
        key={`${elegido.dia}-${elegido.hora}`}
        estado={estado}
        local={local}
        dia={elegido.dia}
        hora={elegido.hora}
        hacer={hacer}
        reservarAca={() => reservar(elegido.dia, elegido.hora)}
        elegir={elegir}
        volver={escritorio ? undefined : () => {
          setVista({ tipo: "turno", turno: null });
          enfocar(`[data-turno="${elegido.hora}"]`);
        }}
      />
    ) : null;

  if (!escritorio) {
    return contenido ?? (
      <DiaMovil
        estado={estado}
        local={local}
        dia={dia}
        esHoy={dia === hoy}
        moverDia={(n) => setDia(dia + n * DIA)}
        irAHoy={() => setDia(hoy)}
        abrir={(hora) => elegir(dia, hora)}
        reservar={() => reservar(dia, null)}
      />
    );
  }

  return (
    <div className="mx-auto flex h-full max-w-[90rem] min-h-[28rem] flex-col gap-4">
      <CabeceraAgenda
        local={local}
        agenda={agenda}
        semana={semana}
        lunesDeHoy={lunesDe(estado.ahora)}
        moverSemana={(n) => setLunes(lunes + n * 7 * DIA)}
        irAHoy={() => {
          const ahora = turnoDeAhora(estado, local);
          setLunes(lunesDe(estado.ahora));
          if (ahora) elegir(ahora.dia, ahora.hora);
        }}
        reservar={() => reservar(elegido?.dia ?? Math.max(hoy, lunes), elegido?.hora ?? null)}
      />
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_22rem] grid-rows-[minmax(0,1fr)_auto] gap-x-4 gap-y-3">
        <TableroSemana semana={semana} agenda={agenda} ahora={estado.ahora} elegido={elegido} elegir={elegir} />
        <aside
          aria-label={vista.tipo === "reservar" ? "Reservar a mano" : "Turno elegido"}
          className="col-start-2 row-start-1 min-h-0 overflow-auto rounded-2xl bg-superficie p-4 shadow-[0_0_0_1px_var(--borde)]"
        >
          {contenido ?? (
            <div className="grid h-full place-content-center text-center text-tinta-suave">Tocá un turno de la grilla para ver quién viene.</div>
          )}
        </aside>
      </div>
    </div>
  );
}
