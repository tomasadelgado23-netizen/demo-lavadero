import { reservasDe } from "../agenda";
import { avisar, buscarCliente, cambiarLocal, delLocal } from "../cambios";
import { cuando } from "../mensajes";
import { nombreLocal } from "../negocio";
import { porQueNoSeReserva, yaPaso } from "../semana";
import { cortarSeguimiento } from "../seguimiento";
import type { Aviso, Cliente, Estado, LocalId } from "../tipos";
import { nombrarCliente } from "./clientes";
import { datosDelCliente, type ErroresCliente } from "./datos-cliente";

/** Un cliente que ya está, o uno nuevo con los mismos datos que pide la carga del auto. */
export type ClienteDeLaReserva = { id: string } | { nombre: string; telefono: string; patente: string };
export type DatosReserva = { local: LocalId; dia: number; hora: number; cliente: ClienteDeLaReserva };
export type ErroresReserva = ErroresCliente & { turno?: string; cliente?: string };
export type ResultadoReserva = { ok: true; estado: Estado; avisoId: string } | { ok: false; errores: ErroresReserva };
export type ResultadoCancelar = { ok: true; estado: Estado } | { ok: false; error: string };

/** El cliente de la reserva: el elegido, o el nuevo (si su patente o su teléfono ya están, ese). */
function quien(e: Estado, c: ClienteDeLaReserva): { estado: Estado; id: string } | { errores: ErroresReserva } {
  if ("id" in c) return buscarCliente(e, c.id) ? { estado: e, id: c.id } : { errores: { cliente: "Elegí un cliente de la lista, o cargalo como nuevo." } };
  const { patente, telefono, nombre, conocido, errores } = datosDelCliente(e, c);
  if (Object.keys(errores).length > 0 || !telefono) return { errores };
  if (conocido) {
    const conAuto = { ...e, clientes: e.clientes.map((x) => (x.id === conocido.id && !x.autos.includes(patente) ? { ...x, autos: [...x.autos, patente] } : x)) };
    return { estado: nombre ? nombrarCliente(conAuto, conocido.id, nombre) : conAuto, id: conocido.id };
  }
  const id = `n${e.secuencia}`;
  const nuevo: Cliente = { id, autos: [patente], telefono, nombre: null, habitual: false, sinPromos: false, descuento: null, promoEn: null, nota: null };
  return { estado: nombrarCliente({ ...e, secuencia: e.secuencia + 1, clientes: [...e.clientes, nuevo] }, id, nombre), id };
}

/**
 * «Reservar a mano» (S11): para quien llama o pasa a preguntar. Ocupa un lugar
 * del turno con las reglas del bot (día abierto, horario, que no haya pasado y
 * cupo) y queda como una reserva del bot, marcada a mano: la ven la agenda,
 * Mostrador y el cierre del día. No le escribe al cliente ni suma un aviso.
 */
export function reservarAMano(e: Estado, datos: DatosReserva): ResultadoReserva {
  const { local, dia, hora } = datos;
  const turno = porQueNoSeReserva(e, local, dia, hora);
  const cliente = quien(e, datos.cliente);
  const errores: ErroresReserva = { ...(turno ? { turno } : {}), ...("errores" in cliente ? cliente.errores : {}) };
  if (turno || "errores" in cliente) return { ok: false, errores };
  const minutos = hora * 60;
  const avisoId = `a${cliente.estado.secuencia}`;
  // Reservó: como con el bot, el seguimiento de ese local espera a ver si viene.
  const avisado = avisar(cortarSeguimiento(cliente.estado, local, cliente.id), local, {
    clienteId: cliente.id,
    tipo: "reserva",
    texto: `Reservada a mano: viene el ${cuando(dia, minutos)} a ${nombreLocal(local)}.`,
    reserva: { dia, minutos, revisada: false, aMano: true },
  });
  return { ok: true, estado: cambiarAviso(avisado, local, avisoId, (a) => ({ ...a, resuelto: true })), avisoId };
}

const cambiarAviso = (e: Estado, local: LocalId, id: string, cambio: (a: Aviso) => Aviso) =>
  cambiarLocal(e, local, (d) => ({ avisos: d.avisos.map((a) => (a.id === id ? cambio(a) : a)) }));

/**
 * Cancela una reserva que está por venir: libera el lugar, no le avisa al
 * cliente y, como queda revisada, al pasar el día no sale «No vino».
 */
export function cancelarReserva(e: Estado, local: LocalId, avisoId: string): ResultadoCancelar {
  const aviso = reservasDe(e, local).find((a) => a.id === avisoId);
  if (!aviso) return { ok: false, error: "Esa reserva ya no está." };
  if (aviso.reserva.llego) return { ok: false, error: "Ya llegó: no se cancela." };
  if (yaPaso(e, aviso.reserva.dia, Math.floor(aviso.reserva.minutos / 60))) return { ok: false, error: "Ese turno ya pasó: no se cancela." };
  const estado = cambiarAviso(e, local, avisoId, (a) => ({
    ...a,
    resuelto: true,
    reserva: { ...aviso.reserva, revisada: true, cancelada: true },
  }));
  return { ok: true, estado };
}

/** «Deshacer» después de cancelar: la reserva vuelve a su turno, como estaba. */
export function deshacerCancelacion(e: Estado, local: LocalId, avisoId: string): Estado {
  const aviso = delLocal(e, local).avisos.find((a) => a.id === avisoId);
  if (!aviso?.reserva?.cancelada) return e;
  const reserva = { ...aviso.reserva, revisada: false };
  delete reserva.cancelada;
  return cambiarAviso(e, local, avisoId, (a) => ({ ...a, reserva }));
}
