import { buscarCliente, delLocal, escribir, pasarUnMinuto } from "../cambios";
import { hacerLugarDetailing } from "../detailing";
import { hacerLugar } from "../lugares";
import * as mensajes from "../mensajes";
import type { Estado } from "../tipos";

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
  const texto = mensajes.autoListo(cliente, lavado, avisoListo, catalogo, e.negocio);
  return { ...escribir(listo, lavado.local, cliente.id, { de: "bot", texto }, idMensaje), ahora: e.ahora };
}

/**
 * El encargado toca Listo, en Lavando o en Secado: «Listo y avisar» manda el
 * WhatsApp; «Listo sin avisar» no (reunión 16/12, S2). Si ocupaba lugar, entra
 * el que espera (S13). Al que espera no se le toca Listo: todavía no se lavó.
 * `origen`: el id del comando; el aviso al cliente lleva ese id.
 */
export function marcarListo(e: Estado, lavadoId: string, avisar = true, origen?: string): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado || lavado.listo !== null || lavado.esperando) return e;
  // El de detailing libera su cupo: entra el que espera en detailing (S3).
  const liberar = lavado.detailing ? hacerLugarDetailing : hacerLugar;
  return liberar(terminar(pasarUnMinuto(e), lavadoId, undefined, avisar, origen), lavado.local);
}
