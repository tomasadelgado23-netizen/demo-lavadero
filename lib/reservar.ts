import { abreEseDia, dentroDelHorario, lugaresLibres, otroLocal, proximoLibre } from "./agenda";
import { avisar, buscarCliente, cambiarLocal, delLocal, escribir } from "./cambios";
import { MINUTO } from "./formato";
import * as mensajes from "./mensajes";
import { nombreLocal } from "./negocio";
import { cortarSeguimiento } from "./seguimiento";
import type { Estado, LocalId, ReservaParcial } from "./tipos";

/** Sin horario pedido, se reserva a la mañana. */
const HORARIO_POR_DEFECTO = 10 * 60;

export function guardarParcial(e: Estado, local: LocalId, clienteId: string, parcial: ReservaParcial | null): Estado {
  return cambiarLocal(e, local, (d) => {
    const pendientes = { ...d.pendientes };
    if (parcial) pendientes[clienteId] = parcial;
    else delete pendientes[clienteId];
    return { pendientes };
  });
}

/**
 * Pide solo lo que falta; con el día, confirma en el local del número si hay
 * cupo (S2). Si el turno está lleno, ofrece el otro local a la misma hora; si
 * los dos están llenos, el próximo turno libre del suyo. La oferta queda
 * pendiente: un «sí» la confirma. El chat sigue en el WhatsApp al que escribió;
 * la reserva y su aviso van al local donde viene.
 */
export function seguirReserva(e: Estado, local: LocalId, clienteId: string, r: ReservaParcial): Estado {
  const destino = r.local ?? local;
  const { agenda } = delLocal(e, destino);
  const preguntar = (parcial: ReservaParcial, pregunta: string) =>
    escribir(guardarParcial(e, local, clienteId, parcial), local, clienteId, { de: "bot", texto: pregunta });
  // Mientras falta un dato, no se olvida del local que pidió (S9).
  const conLocal = (parcial: ReservaParcial): ReservaParcial => (r.local ? { ...parcial, local: r.local } : parcial);

  if (r.minutos !== null && !dentroDelHorario(e, destino, r.minutos)) {
    return preguntar(conLocal({ dia: r.dia, minutos: null }), mensajes.fueraDeHorario(agenda.abre, agenda.cierra));
  }
  if (r.dia === null) return preguntar(conLocal({ dia: null, minutos: r.minutos }), mensajes.pedirDia);
  const minutos = r.minutos ?? (dentroDelHorario(e, destino, HORARIO_POR_DEFECTO) ? HORARIO_POR_DEFECTO : agenda.abre * 60);
  if (r.dia + minutos * MINUTO <= e.ahora) return preguntar(conLocal({ dia: null, minutos: null }), mensajes.yaPaso);
  if (!abreEseDia(e, destino, r.dia)) return preguntar(conLocal({ dia: null, minutos: r.minutos }), mensajes.diaCerrado(r.dia));
  if (lugaresLibres(e, destino, r.dia, minutos) > 0) return confirmar(e, local, clienteId, destino, r.dia, minutos);

  const otro = otroLocal(destino);
  if (lugaresLibres(e, otro, r.dia, minutos) > 0) {
    const parcial = { dia: r.dia, minutos, ...(otro === local ? {} : { local: otro }) };
    return preguntar(parcial, mensajes.ofrecerOtroLocal(minutos, destino, otro));
  }
  const libre = proximoLibre(e, local, r.dia, minutos);
  if (!libre) {
    const avisado = avisar(guardarParcial(e, local, clienteId, null), local, { clienteId, tipo: "persona", texto: "Quiere reservar y no hay lugar en dos semanas." });
    return escribir(avisado, local, clienteId, { de: "bot", texto: mensajes.sinLugarCerca });
  }
  const oferta = mensajes.ofrecerOtroTurno(minutos, destino, otro, libre.dia === r.dia, libre.dia, libre.minutos);
  return preguntar(libre, oferta);
}

function confirmar(e: Estado, local: LocalId, clienteId: string, destino: LocalId, dia: number, minutos: number): Estado {
  const descuento = buscarCliente(e, clienteId)?.descuento ?? null;
  const quedan = lugaresLibres(e, destino, dia, minutos) - 1;
  const confirmada = escribir(guardarParcial(e, local, clienteId, null), local, clienteId, {
    de: "bot",
    texto: mensajes.reservaConfirmada(dia, minutos, destino, descuento),
  });
  const desde = destino === local ? "" : mensajes.desdeOtroWhatsApp(local);
  // Reservó: el seguimiento del local donde escribió se corta, como si hubiera vuelto.
  return avisar(cortarSeguimiento(confirmada, local, clienteId), destino, {
    clienteId,
    tipo: "reserva",
    texto: `Viene el ${mensajes.cuando(dia, minutos)} a ${nombreLocal(destino)}${desde}. ${mensajes.lugaresQuedan(quedan, minutos)}`,
    // Pasado ese día, `vencerReservas` mira si vino; al cargar su auto ese día, queda «llegó».
    reserva: { dia, minutos, revisada: false },
  });
}
