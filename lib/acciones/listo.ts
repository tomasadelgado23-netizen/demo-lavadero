import { buscarCliente, cambiarLocal, delLocal, escribir, pasarUnMinuto } from "../cambios";
import * as mensajes from "../mensajes";
import type { Estado } from "../tipos";

/** Lo termina a la hora `momento` (por defecto, ahora): el aviso al cliente sale a esa hora. */
export function terminar(e: Estado, lavadoId: string, momento = e.ahora): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  const cliente = lavado && buscarCliente(e, lavado.clienteId);
  if (!lavado || !cliente || lavado.listo !== null) return e;
  const listo = { ...e, ahora: momento, lavados: e.lavados.map((l) => (l.id === lavadoId ? { ...l, listo: momento } : l)) };
  // Sale por el WhatsApp del local donde se lavó, con el aviso de ese local.
  const { avisoListo, catalogo } = delLocal(e, lavado.local);
  const texto = mensajes.autoListo(cliente, lavado, avisoListo, catalogo, e.negocio);
  return { ...escribir(listo, lavado.local, cliente.id, { de: "bot", texto }), ahora: e.ahora };
}

/** El encargado toca Listo: sale el aviso y la conversación en pantalla pasa a ser la de ese cliente. */
export function marcarListo(e: Estado, lavadoId: string): Estado {
  const lavado = e.lavados.find((l) => l.id === lavadoId);
  if (!lavado || lavado.listo !== null) return e;
  return cambiarLocal(terminar(pasarUnMinuto(e), lavadoId), lavado.local, { clienteActivo: lavado.clienteId });
}
