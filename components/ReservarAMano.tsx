import { useState } from "react";
import { cancelarReserva, reservarAMano, type ErroresReserva } from "@/lib/acciones";
import { diaCortoConFecha, horaDelTurno } from "@/lib/formato-agenda";
import type { DiaDeLaSemana } from "@/lib/semana";
import type { Estado, LocalId } from "@/lib/tipos";
import type { Hacer } from "./Demo";
import { ElegirCliente, type ClienteDelFormulario } from "./ElegirCliente";
import { ElegirTurno } from "./ElegirTurno";
import { IconoIzquierda, IconoSinMensaje, IconoX } from "./IconosAgenda";

const ORDEN = ["cliente", "nombre", "telefono", "patente"] as const;

/**
 * «Reservar a mano» (S11): para quien llama o pasa a preguntar. Ocupa un lugar
 * como una reserva del bot, pero no le escribe al cliente. Se puede deshacer.
 */
export function ReservarAMano(props: {
  estado: Estado;
  local: LocalId;
  semana: DiaDeLaSemana[];
  inicial: { dia: number; hora: number | null };
  hacer: Hacer;
  cerrar: () => void;
  reservado: (dia: number, hora: number) => void;
  enHoja?: boolean;
}) {
  const { estado, local, semana, inicial, hacer, cerrar, reservado, enHoja = false } = props;
  const sePuede = (d: DiaDeLaSemana) => d.abre && !d.pasado;
  const [dia, setDia] = useState(() => (semana.find((d) => d.dia === inicial.dia && sePuede(d)) ?? semana.find(sePuede) ?? semana[0]).dia);
  const [hora, setHora] = useState<number | null>(() => {
    const t = semana.find((d) => d.dia === dia)?.turnos.find((x) => x.hora === inicial.hora);
    return t && t.estado !== "paso" ? t.hora : null;
  });
  const [cliente, setCliente] = useState<ClienteDelFormulario>({ modo: "existente", q: "", clienteId: "", nombre: "", telefono: "", patente: "" });
  const [errores, setErrores] = useState<ErroresReserva>({});
  const turno = semana.find((d) => d.dia === dia)?.turnos.find((t) => t.hora === hora);
  const sinLugar = !turno || turno.estado !== "libre";

  const elegirDia = (d: number) => {
    setDia(d);
    const t = semana.find((x) => x.dia === d)?.turnos.find((x) => x.hora === hora);
    if (!t || t.estado === "paso") setHora(null);
    setErrores({});
  };

  const enviar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const quien = cliente.modo === "existente" ? { id: cliente.clienteId } : { nombre: cliente.nombre, telefono: cliente.telefono, patente: cliente.patente };
    // Sin hora, igual se revisa el cliente: todos los errores juntos.
    const r = reservarAMano(estado, { local, dia, hora: hora ?? -1, cliente: quien });
    if (!r.ok || hora === null) {
      setErrores({ ...(r.ok ? {} : r.errores), ...(hora === null ? { turno: "Elegí una hora." } : {}) });
      const primero = ORDEN.find((k) => !r.ok && r.errores[k]);
      if (hora === null) document.querySelector<HTMLInputElement>('input[name="hora-reserva"]:not(:disabled)')?.focus();
      else if (primero) document.getElementById(`reserva-${primero}`)?.focus();
      return;
    }
    const clienteId = r.estado.locales[local].avisos.find((a) => a.id === r.avisoId)?.clienteId;
    const nombre = r.estado.clientes.find((c) => c.id === clienteId)?.nombre ?? "el cliente";
    hacer(() => r.estado, {
      texto: `Reservado: ${nombre}, ${diaCortoConFecha(dia)} a las ${horaDelTurno(hora)}. No se le avisó.`,
      deshacer: (e) => {
        const c = cancelarReserva(e, local, r.avisoId);
        return c.ok ? c.estado : e;
      },
    });
    reservado(dia, hora);
  };

  return (
    <form onSubmit={enviar} noValidate aria-labelledby="reservar-titulo" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {enHoja ? (
          <button type="button" onClick={cerrar} className="-mt-2 inline-flex min-h-11 basis-full items-center gap-1 text-sm text-tinta-suave">
            <IconoIzquierda chico />
            Volver
          </button>
        ) : null}
        <h3 id="reservar-titulo" tabIndex={-1} className="text-xl font-semibold outline-none">Reservar a mano</h3>
        {enHoja ? null : (
          <button type="button" onClick={cerrar} aria-label="Cerrar sin reservar" className="grid size-10 place-items-center rounded-lg bg-hundido ring-1 ring-borde-fuerte ring-inset hover:bg-hundido-hover">
            <IconoX />
          </button>
        )}
      </div>
      <p className="-mt-2 text-[0.8125rem] text-tinta-suave">Para quien llama o pasa a preguntar. Ocupa un lugar del turno, igual que una reserva por WhatsApp.</p>

      <ElegirTurno
        semana={semana}
        cupo={estado.locales[local].agenda.cupo}
        dia={dia}
        hora={hora}
        elegirDia={elegirDia}
        elegirHora={(h) => {
          setHora(h);
          setErrores({});
        }}
        error={errores.turno}
      />
      <ElegirCliente
        estado={estado}
        datos={cliente}
        cambiar={(c) => {
          setCliente((x) => ({ ...x, ...c }));
          setErrores((x) => ({ ...x, cliente: undefined, ...Object.fromEntries(Object.keys(c).map((k) => [k, undefined])) }));
        }}
        errores={errores}
      />

      <div className="grid gap-2">
        <p id="no-avisa" className="flex items-center gap-1.5 text-[0.8125rem] text-tinta-tenue">
          <IconoSinMensaje chico />
          No le avisa al cliente: la reserva queda solo en la agenda.
        </p>
        <div className="flex gap-2">
          <button type="submit" aria-disabled={sinLugar} aria-describedby="no-avisa" className={`boton flex-1 ${sinLugar ? "bg-hundido text-tinta-tenue ring-1 ring-borde-fuerte ring-inset" : "boton-fuerte"}`}>
            {hora === null ? "Reservar" : `Reservar ${diaCortoConFecha(dia)} a las ${horaDelTurno(hora)}`}
          </button>
          <button type="button" onClick={cerrar} className="boton boton-secundario">Cancelar</button>
        </div>
      </div>
    </form>
  );
}
