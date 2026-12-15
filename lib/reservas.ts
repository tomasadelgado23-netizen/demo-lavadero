import { avisar, buscarCliente, cambiarLocal, delLocal } from "./cambios";
import { ultimosLavados } from "./consultas";
import { inicioDelDia } from "./formato";
import * as mensajes from "./mensajes";
import { anotarContacto } from "./seguimiento";
import type { Aviso, Estado, LocalId } from "./tipos";

/**
 * Las reservas que hizo el WhatsApp de un local, cuando el reloj pasa su día
 * (S31): si ese día lavó en ese local, la reserva se cierra sola; si no, deja de
 * estar pendiente y el equipo recibe el aviso «No vino a su reserva».
 */
export function vencerReservas(e: Estado, local: LocalId): Estado {
  const hoy = inicioDelDia(e.ahora);
  const vencidas = delLocal(e, local).avisos.filter(
    (a): a is Aviso & { reserva: NonNullable<Aviso["reserva"]> } => a.tipo === "reserva" && !!a.reserva && !a.reserva.revisada && a.reserva.dia < hoy,
  );
  return vencidas.reduce((x, a) => {
    const { dia, minutos } = a.reserva;
    const revisada = cambiarLocal(x, local, (d) => ({
      avisos: d.avisos.map((b) => (b.id === a.id ? { ...b, resuelto: true, reserva: { ...a.reserva, revisada: true } } : b)),
    }));
    const vino = x.lavados.some((l) => l.clienteId === a.clienteId && l.local === local && inicioDelDia(l.entro) === dia);
    const cliente = buscarCliente(x, a.clienteId);
    if (vino || !cliente) return revisada;
    const patente = ultimosLavados(x, local).get(cliente.id)?.patente ?? cliente.autos[0];
    return avisar(revisada, local, { clienteId: cliente.id, tipo: "noVino", texto: mensajes.avisoNoVino(cliente, patente, dia, minutos) });
  }, e);
}

/**
 * «Escribirle» en el aviso «No vino a su reserva»: abre su conversación en ese
 * local y cierra el aviso. Como en el seguimiento, cuenta como recontacto: lo
 * automático espera antes de mandarle otra cosa.
 */
export function escribirleQueNoVino(e: Estado, local: LocalId, avisoId: string): Estado {
  const aviso = delLocal(e, local).avisos.find((a) => a.id === avisoId && a.tipo === "noVino" && !a.resuelto);
  if (!aviso) return e;
  return cambiarLocal(anotarContacto(e, local, aviso.clienteId, "recontacto"), local, (d) => ({
    avisos: d.avisos.map((a) => (a.id === avisoId ? { ...a, resuelto: true } : a)),
    clienteActivo: aviso.clienteId,
  }));
}
