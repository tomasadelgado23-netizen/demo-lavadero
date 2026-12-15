import { avisar, cambiarLocal, delLocal, escribir } from "../cambios";
import * as mensajes from "../mensajes";
import { LOCALES } from "../negocio";
import type { Aviso, Estado, LocalId } from "../tipos";
import { anotarContacto, puedeContactar, seguimientoDe, seguimientos, type Seguimiento } from "./etapas";

const AVISOS_DEL_SEGUIMIENTO: Aviso["tipo"][] = ["recordatorio", "recontactar"];

const desdeLaVisita = (s: Seguimiento) => (a: { clienteId: string; hora: number }) =>
  a.clienteId === s.cliente.id && a.hora > s.ultimo.entro;

export const resolver = (e: Estado, local: LocalId, que: (a: Aviso) => boolean): Estado =>
  cambiarLocal(e, local, (d) => ({ avisos: d.avisos.map((a) => (!a.resuelto && que(a) ? { ...a, resuelto: true } : a)) }));

/** Reservó en ese local (o volvió: ver `cortarEnLosDos`): los avisos del seguimiento de ese cliente ahí desaparecen. */
export const cortarSeguimiento = (e: Estado, local: LocalId, clienteId: string): Estado =>
  resolver(e, local, (a) => a.clienteId === clienteId && AVISOS_DEL_SEGUIMIENTO.includes(a.tipo));

/** Volvió a lavar, en cualquiera de los dos: está al día en los dos (S36). */
export const cortarEnLosDos = (e: Estado, clienteId: string): Estado =>
  LOCALES.reduce((x, local) => cortarSeguimiento(x, local, clienteId), e);

export const textoDelAviso = (tipo: "recordatorio" | "recontactar", s: Seguimiento) =>
  (tipo === "recordatorio" ? mensajes.avisoRecordatorio : mensajes.avisoRecontactar)(s.cliente, s.ultimo.patente, s.dias, s.ritmo);

export function mandarRecordatorio(e: Estado, local: LocalId, s: Seguimiento): Estado {
  const texto = mensajes.recordatorio(s.cliente, delLocal(e, local).seguimiento.textoRecordatorio, s.dias, s.ultimo.patente, e.negocio);
  return anotarContacto(escribir(e, local, s.cliente.id, { de: "bot", texto }), local, s.cliente.id, "recordatorio");
}

/** Lo que pasa con cada cliente de ese local al adelantar el reloj. Un solo mensaje automático por etapa. */
export function seguir(e: Estado, local: LocalId): Estado {
  return alDia(seguimientos(e, local).reduce((x, s) => {
    const desde = desdeLaVisita(s);
    const { avisos, contactos, seguimiento } = delLocal(x, local);
    const delSeguimiento = (tipo: Aviso["tipo"]) => (a: Aviso) => a.tipo === tipo && desde(a);
    if (s.etapa === "perdido") return cortarSeguimiento(x, local, s.cliente.id);
    // Mientras el equipo tiene abierto el «No vino a su reserva», no le suma otro aviso ni un recordatorio.
    if (avisos.some((a) => a.clienteId === s.cliente.id && a.tipo === "noVino" && !a.resuelto)) return x;
    if (s.etapa === "recontactar") {
      const sinRecordatorio = resolver(x, local, delSeguimiento("recordatorio"));
      if (avisos.some(delSeguimiento("recontactar"))) return sinRecordatorio;
      return avisar(sinRecordatorio, local, { clienteId: s.cliente.id, tipo: "recontactar", texto: textoDelAviso("recontactar", s) });
    }
    if (s.etapa !== "atrasado") return x;
    const recordado = contactos.some((c) => c.tipo === "recordatorio" && desde(c));
    if (recordado || avisos.some(delSeguimiento("recordatorio"))) return x;
    if (!seguimiento.automatico) {
      return avisar(x, local, { clienteId: s.cliente.id, tipo: "recordatorio", texto: textoDelAviso("recordatorio", s) });
    }
    // Nunca de todo la misma semana: ni con otro mensaje reciente ni con el premium por ofrecer.
    const premium = avisos.some((a) => a.clienteId === s.cliente.id && a.tipo === "premium" && !a.resuelto);
    return premium || !puedeContactar(x, local, s.cliente.id) ? x : mandarRecordatorio(x, local, s);
  }, e), local);
}

/** Los avisos abiertos del seguimiento cuentan los días de hoy, no los del día en que se crearon. */
function alDia(e: Estado, local: LocalId): Estado {
  return cambiarLocal(e, local, (d) => ({
    avisos: d.avisos.map((a) => {
      if (a.resuelto || (a.tipo !== "recordatorio" && a.tipo !== "recontactar")) return a;
      const s = seguimientoDe(e, local, a.clienteId);
      return s ? { ...a, texto: textoDelAviso(a.tipo, s) } : a;
    }),
  }));
}
