import { avisar, buscarCliente, cambiarLocal, delLocal, escribir, pasarUnMinuto } from "../cambios";
import { diasEntre } from "../formato";
import * as mensajes from "../mensajes";
import { CON_CERA } from "../negocio";
import { anotarContacto, puedeContactar, seguimientoDe } from "../seguimiento";
import type { Estado, Lavado, LocalId } from "../tipos";

/**
 * Al equipo del local: a quién se le venció la cera de un premium hecho ahí,
 * para ofrecerle otro. Uno por premium; espera si le llegó otro mensaje de venta
 * en la semana (de cualquier local), y hasta un mes después de vencida (después
 * ya no es el momento).
 */
export function avisarCerasVencidas(e: Estado, local: LocalId): Estado {
  const { diasCera } = delLocal(e, local);
  const ultimosConCera = new Map<string, Lavado>();
  for (const l of e.lavados) {
    if (l.local !== local) continue;
    if (l.listo !== null && CON_CERA.includes(l.servicio) && l.listo >= (ultimosConCera.get(l.clienteId)?.listo ?? 0)) {
      ultimosConCera.set(l.clienteId, l);
    }
  }
  return [...ultimosConCera.values()].reduce((x, l) => {
    const cliente = buscarCliente(x, l.clienteId);
    const dias = diasEntre(l.listo ?? 0, x.ahora);
    const yaAvisado = delLocal(x, local).avisos.some((a) => a.clienteId === l.clienteId && a.tipo === "premium" && a.hora > l.entro);
    const enFecha = dias >= diasCera && dias <= diasCera + 30;
    if (!cliente || !enFecha || yaAvisado || seguimientoDe(x, local, l.clienteId) === null || !puedeContactar(x, local, l.clienteId)) return x;
    const texto = mensajes.ceraVencida(cliente, l, diasEntre(l.listo ?? 0, x.ahora), delLocal(x, local).catalogo);
    return avisar(x, local, { clienteId: cliente.id, tipo: "premium", texto });
  }, e);
}

/** El equipo del local toca "Ofrecérselo": sale el WhatsApp de ese local y el aviso queda resuelto. `origen`: el id del comando, el del mensaje. */
export function ofrecerPremium(e: Estado, local: LocalId, avisoId: string, origen?: string): Estado {
  const aviso = delLocal(e, local).avisos.find((a) => a.id === avisoId && a.tipo === "premium" && !a.resuelto);
  const cliente = aviso && buscarCliente(e, aviso.clienteId);
  if (!aviso || !cliente) return e;
  const ultimo = e.lavados.filter((l) => l.clienteId === cliente.id && l.local === local && CON_CERA.includes(l.servicio)).at(-1);
  const escrito = anotarContacto(
    escribir(pasarUnMinuto(e), local, cliente.id, { de: "bot", texto: mensajes.ofertaPremium(cliente, ultimo?.patente ?? cliente.autos[0]) }, origen),
    local,
    cliente.id,
    "premium",
  );
  return cambiarLocal(escrito, local, (d) => ({
    avisos: d.avisos.map((a) => (a.id === avisoId ? { ...a, resuelto: true } : a)),
  }));
}
