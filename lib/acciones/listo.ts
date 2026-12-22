import { buscarCliente, delLocal, escribir } from "../cambios";
import { hacerLugarDetailing } from "../detailing";
import { estadoDe, hacerLugar } from "../lugares";
import * as mensajes from "../mensajes";
import { nombreLocal } from "../negocio";
import type { Estado, Lavado } from "../tipos";

/**
 * Lo termina a la hora `momento` (por defecto, ahora). Con `avisar`, el aviso al
 * cliente sale a esa hora; sin avisar (el cliente espera en el local) no sale nada.
 * `idMensaje`: el id del aviso, cuando lo da un comando.
 */
export function terminar(e: Estado, lavadoId: string, momento = e.ahora, avisar = true, idMensaje?: string): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  const cliente = lavado && buscarCliente(e, lavado.clienteId);
  if (!lavado || !cliente || lavado.listo !== null) return e;
  const listo = { ...e, ahora: momento, lavados: e.lavados.map((l) => (l.id === lavadoId ? { ...l, listo: momento, avisado: avisar } : l)) };
  if (!avisar) return { ...listo, ahora: e.ahora };
  // Sale por el WhatsApp del local donde se lavó, con el aviso de ese local.
  const { avisoListo, catalogo } = delLocal(e, lavado.local);
  const texto = mensajes.autoListo(cliente, lavado, avisoListo, catalogo, e.negocio, nombreLocal(e, lavado.local));
  return { ...escribir(listo, lavado.local, cliente.id, { de: "bot", texto }, idMensaje), ahora: e.ahora };
}

/** Reunión en Alvear: «es obligatorio secar los autos». Lo que se le dice a quien toca Listo en Lavando. */
export const PRIMERO_SECADO = "Primero pasalo a secado.";

/** Un auto del lavado que sigue en Lavando: no se termina hasta pasar por secado. El detailing no se seca. */
const faltaSecar = (l: Lavado) => !l.detailing && estadoDe(l) === "lavando";

/**
 * El encargado toca Listo en Secado (o en Detailing): «Listo y avisar» manda el
 * WhatsApp; «Listo sin avisar» no (reunión 16/12, S2). Si ocupaba lugar, entra
 * el que espera (S13). Al que espera no se le toca Listo: todavía no se lavó; al
 * que sigue en Lavando tampoco: primero se seca (reunión en Alvear).
 * `origen`: el id del comando; el aviso al cliente lleva ese id.
 */
export function marcarListo(e: Estado, lavadoId: string, avisar = true, origen?: string): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado || lavado.listo !== null || lavado.esperando || faltaSecar(lavado)) return e;
  // El de detailing libera su cupo: entra el que espera en detailing (S3).
  const liberar = lavado.detailing ? hacerLugarDetailing : hacerLugar;
  return liberar(terminar(e, lavadoId, undefined, avisar, origen), lavado.local);
}

/** Lo que aplica el comando «Listo»: como `marcarListo`, pero si sigue en Lavando dice por qué no. */
export function tocarListo(e: Estado, lavadoId: string, avisar: boolean, origen?: string): { ok: true; estado: Estado } | { ok: false; errores: { lavado: string } } {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (lavado && faltaSecar(lavado)) return { ok: false, errores: { lavado: PRIMERO_SECADO } };
  return { ok: true, estado: marcarListo(e, lavadoId, avisar, origen) };
}
