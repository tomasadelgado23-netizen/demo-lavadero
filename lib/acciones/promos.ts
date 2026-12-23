import { cambiarLocal, delLocal, escribir } from "../cambios";
import { clientesDe, lavadosDe } from "../consultas";
import { inicioDelDia, recortar } from "../formato";
import * as mensajes from "../mensajes";
import { nombreLocal } from "../negocio";
import { anotarContacto } from "../seguimiento";
import type { Cliente, Estado, LocalId, NuevaPromo, Promo } from "../tipos";

export type ResultadoPromo = { ok: true; estado: Estado } | { ok: false; errores: { promo?: string } };

const entero = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max;

/**
 * El dueño arma una promo en un local. Una por tipo: la nueva reemplaza a la anterior del mismo tipo.
 * `origen`: el id del comando, que pasa a ser el de la promo.
 */
export function crearPromo(e: Estado, local: LocalId, nueva: NuevaPromo, origen?: string): ResultadoPromo {
  const numerosBien = entero(nueva.descuento, 5, 90) && (nueva.tipo !== "cadaN" || entero(nueva.cada, 2, 20));
  if (!numerosBien) return { ok: false, errores: { promo: "Revisá los números de la promo." } };
  if (nueva.tipo === "unDia" && nueva.dia < inicioDelDia(e.ahora)) return { ok: false, errores: { promo: "Elegí hoy o un día que venga." } };
  // `desde`: lo cargado antes no la tiene; el cobro lo aclara (QA 23/12, S6). Re-crearla el
  // mismo día lo mueve, pero la nota mira el importe: al que ya tuvo el descuento no se le pone.
  const promo: Promo = { ...nueva, id: origen ?? `p${e.secuencia}`, desde: e.ahora };
  const conPromo = cambiarLocal({ ...e, secuencia: e.secuencia + 1 }, local, (d) => ({
    promos: [...d.promos.filter((p) => p.tipo !== nueva.tipo), promo],
  }));
  return { ok: true, estado: conPromo };
}

export const terminarPromo = (e: Estado, local: LocalId, id: string): Estado =>
  cambiarLocal(e, local, (d) => ({ promos: d.promos.filter((p) => p.id !== id) }));

/** El id del mensaje a cada cliente cuando lo manda un comando: uno por cliente. */
const idPara = (origen: string | undefined, c: Cliente) => (origen ? `${origen}:${c.id}` : undefined);

/** A quiénes les llega lo que manda el local: sus clientes, menos los que pidieron la baja (en cualquier local). */
export const destinatariosDelLocal = (e: Estado, local: LocalId) => clientesDe(e, local).filter((c) => !c.sinPromos);

/**
 * El texto de la promo `id` del local (o del «traé tu auto», sin descuento) para
 * `c`. Con `c` en `PARA_TODOS`, el mismo para todos. `undefined`: no hay esa promo.
 */
function textoDePromo(e: Estado, local: LocalId, id: string | "traeTuAuto"): ((c: Cliente) => string) | undefined {
  const promo = delLocal(e, local).promos.find((p) => p.id === id);
  if (!promo && id !== "traeTuAuto") return undefined;
  return (c: Cliente) => {
    if (!promo) return mensajes.traeTuAuto(c, nombreLocal(e, local), e.negocio, e.locales[local].horario);
    if (promo.tipo === "segundoAuto") return mensajes.promoSegundoAuto(c, promo.descuento, e.negocio);
    if (promo.tipo === "unDia") return mensajes.promoUnDia(c, promo.dia, promo.descuento, e.negocio);
    const faltan = c === mensajes.PARA_TODOS ? null : promo.cada - (lavadosDe(e, local, c.id) % promo.cada);
    return mensajes.promoCadaN(c, promo.cada, promo.descuento, faltan, e.negocio);
  };
}

/** El mensaje para mandar a todos de una vez desde el teléfono (S7): sin nombre ni cuenta de lavados. `null`: no hay esa promo. */
export const textoParaTodos = (e: Estado, local: LocalId, id: string | "traeTuAuto"): string | null =>
  textoDePromo(e, local, id)?.(mensajes.PARA_TODOS) ?? null;

/** El mensaje de la promo del local (o el «traé tu auto», sin descuento) a sus clientes, por su WhatsApp. */
export function avisarPromo(e: Estado, local: LocalId, id: string | "traeTuAuto", origen?: string): Estado {
  const texto = textoDePromo(e, local, id);
  if (!texto) return e;
  const lista = destinatariosDelLocal(e, local);
  if (lista.length === 0) return e;
  const enviada = lista.reduce(
    (x, c) => anotarContacto(escribir(x, local, c.id, { de: "bot", texto: texto(c) }, idPara(origen, c)), local, c.id, "promo"),
    e,
  );
  return enviada;
}

/** El dueño escribe lo que quiera y les llega a los clientes del local que no pidieron la baja. */
export function mandarMensajeLibre(
  e: Estado,
  local: LocalId,
  entrada: string,
  origen?: string,
): { ok: true; estado: Estado } | { ok: false; errores: { mensaje?: string } } {
  const texto = recortar(entrada.trim(), 500);
  if (texto === "") return { ok: false, errores: { mensaje: "Escribí el mensaje." } };
  const lista = destinatariosDelLocal(e, local);
  const enviada = lista.reduce(
    (x, c) => anotarContacto(escribir(x, local, c.id, { de: "bot", texto: mensajes.libre(c, texto) }, idPara(origen, c)), local, c.id, "promo"),
    e,
  );
  return { ok: true, estado: enviada };
}
