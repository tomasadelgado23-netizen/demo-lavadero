import { avisar, buscarCliente, cambiarCliente, cambiarLocal, delLocal, escribir, pasarUnMinuto } from "./cambios";
import { ultimosLavados } from "./consultas";
import { DIA, diasEntre, inicioDelDia } from "./formato";
import * as mensajes from "./mensajes";
import { DESCUENTO_RECONTACTO, LOCALES } from "./negocio";
import type { AjustesSeguimiento, Aviso, Cliente, Contacto, Estado, Lavado, LocalId } from "./tipos";

/**
 * Seguimiento de los que no vuelven. Cada cliente tiene su ritmo y pasa por
 * etapas que se cuentan desde su última visita: al día, atrasado (le llega un
 * recordatorio suave), para recontactar (el equipo decide) y perdido.
 * Cada local sigue a sus clientes con sus lavados, sus plazos y su WhatsApp
 * (S32); la espera entre mensajes de venta mira los dos: la persona es una.
 * Los días se cuentan desde la última visita a cualquiera de los dos: si lavó
 * en cualquier local, está al día (S36).
 */

export type Etapa = "alDia" | "atrasado" | "recontactar" | "perdido";
/** `ultimo`: su última visita, en cualquiera de los dos locales (S36). `ritmo`: el de este local. */
export type Seguimiento = { cliente: Cliente; etapa: Etapa; dias: number; ritmo: number; ultimo: Lavado };

const AVISOS_DEL_SEGUIMIENTO: Aviso["tipo"][] = ["recordatorio", "recontactar"];

/** Cada cuántos días viene a ese local: el promedio entre visitas de días distintos. Con una sola, el plazo del dueño. */
export function ritmoDe(e: Estado, local: LocalId, clienteId: string): number {
  const dias = [
    ...new Set(
      e.lavados.filter((l) => l.clienteId === clienteId && l.local === local && l.listo !== null).map((l) => inicioDelDia(l.listo ?? 0)),
    ),
  ].sort((a, b) => a - b);
  if (dias.length < 2) return delLocal(e, local).seguimiento.diasPrimeraVez;
  return Math.max(1, Math.round((dias.at(-1)! - dias[0]) / DIA / (dias.length - 1)));
}

/**
 * Dónde está el cliente para ese local. `null` si no entra al seguimiento: no
 * vino a ese local, pidió la baja, está adentro (en cualquiera) o ya reservó ahí.
 * El ritmo es el de ese local; los días, desde la última visita a cualquiera.
 */
export function seguimientoDe(e: Estado, local: LocalId, clienteId: string): Seguimiento | null {
  const cliente = buscarCliente(e, clienteId);
  const ultimo = ultimosLavados(e, local).has(clienteId) ? ultimosLavados(e).get(clienteId) : undefined;
  if (!cliente || cliente.sinPromos || !ultimo?.listo) return null;
  if (e.lavados.some((l) => l.clienteId === clienteId && l.listo === null)) return null;
  const { avisos, seguimiento: s } = delLocal(e, local);
  // Una reserva corta el seguimiento mientras está por venir; si pasó el día y no vino, vuelve a contar.
  if (avisos.some((a) => a.clienteId === clienteId && a.tipo === "reserva" && a.hora > ultimo.entro && !a.reserva?.revisada)) return null;
  const dias = diasEntre(ultimo.listo, e.ahora);
  const ritmo = ritmoDe(e, local, clienteId);
  const etapa: Etapa =
    dias > s.diasPerdido ? "perdido" : dias > ritmo + s.diasRecontactar ? "recontactar" : dias > ritmo ? "atrasado" : "alDia";
  return { cliente, etapa, dias, ritmo, ultimo };
}

export const seguimientos = (e: Estado, local: LocalId): Seguimiento[] =>
  e.clientes.flatMap((c) => seguimientoDe(e, local, c.id) ?? []).sort((a, b) => b.dias - a.dias);

export const perdidos = (e: Estado, local: LocalId) => seguimientos(e, local).filter((s) => s.etapa === "perdido");

/** Los que se pasaron de su ritmo y todavía se pueden recuperar. Los perdidos van en otra lista. */
export const pasadosDeRitmo = (e: Estado, local: LocalId) =>
  seguimientos(e, local).filter((s) => s.etapa === "atrasado" || s.etapa === "recontactar");

/** Lo que muestra el dueño: los avisos para recontactar que siguen abiertos en ese local. */
export const paraRecontactar = (e: Estado, local: LocalId) =>
  delLocal(e, local).avisos.filter((a) => a.tipo === "recontactar" && !a.resuelto).length;

/** Los dos locales juntos: el reporte de las 21 es uno solo. */
export const paraRecontactarEnTotal = (e: Estado) => LOCALES.reduce((t, local) => t + paraRecontactar(e, local), 0);

/**
 * Lo automático espera si le llegó cualquier mensaje de venta, de cualquiera de
 * los dos locales, hace menos de `diasEntreMensajes` (el del local que lo manda).
 */
export const puedeContactar = (e: Estado, local: LocalId, clienteId: string) =>
  !LOCALES.some((l) =>
    delLocal(e, l).contactos.some(
      (c) => c.clienteId === clienteId && e.ahora - c.hora < delLocal(e, local).seguimiento.diasEntreMensajes * DIA,
    ),
  );

export const anotarContacto = (e: Estado, local: LocalId, clienteId: string, tipo: Contacto["tipo"]): Estado =>
  cambiarLocal(e, local, (d) => ({ contactos: [...d.contactos, { clienteId, tipo, hora: e.ahora }] }));

const desdeLaVisita = (s: Seguimiento) => (a: { clienteId: string; hora: number }) =>
  a.clienteId === s.cliente.id && a.hora > s.ultimo.entro;

const resolver = (e: Estado, local: LocalId, que: (a: Aviso) => boolean): Estado =>
  cambiarLocal(e, local, (d) => ({ avisos: d.avisos.map((a) => (!a.resuelto && que(a) ? { ...a, resuelto: true } : a)) }));

/** Reservó en ese local (o volvió: ver `cortarEnLosDos`): los avisos del seguimiento de ese cliente ahí desaparecen. */
export const cortarSeguimiento = (e: Estado, local: LocalId, clienteId: string): Estado =>
  resolver(e, local, (a) => a.clienteId === clienteId && AVISOS_DEL_SEGUIMIENTO.includes(a.tipo));

/** Volvió a lavar, en cualquiera de los dos: está al día en los dos (S36). */
export const cortarEnLosDos = (e: Estado, clienteId: string): Estado =>
  LOCALES.reduce((x, local) => cortarSeguimiento(x, local, clienteId), e);

export const textoDelAviso = (tipo: "recordatorio" | "recontactar", s: Seguimiento) =>
  (tipo === "recordatorio" ? mensajes.avisoRecordatorio : mensajes.avisoRecontactar)(s.cliente, s.ultimo.patente, s.dias, s.ritmo);

function mandarRecordatorio(e: Estado, local: LocalId, s: Seguimiento): Estado {
  const texto = mensajes.recordatorio(s.cliente, delLocal(e, local).seguimiento.textoRecordatorio, s.dias, s.ultimo.patente);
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

/** El aviso abierto y dónde está su cliente, o nada si ya no corresponde. */
function delAviso(e: Estado, local: LocalId, avisoId: string, tipo: Aviso["tipo"]) {
  const aviso = delLocal(e, local).avisos.find((a) => a.id === avisoId && a.tipo === tipo && !a.resuelto);
  const s = aviso && seguimientoDe(e, local, aviso.clienteId);
  return aviso && s ? { aviso, s } : null;
}

const cerrar = (e: Estado, local: LocalId, avisoId: string, clienteId: string): Estado =>
  cambiarLocal(resolver(e, local, (a) => a.id === avisoId), local, { clienteActivo: clienteId });

/** El dueño aprobó el recordatorio: sale ahora, aunque haya otro mensaje reciente (lo decidió él). */
export function aprobarRecordatorio(e: Estado, local: LocalId, avisoId: string): Estado {
  const hallado = delAviso(e, local, avisoId, "recordatorio");
  if (!hallado) return e;
  return cerrar(mandarRecordatorio(pasarUnMinuto(e), local, hallado.s), local, avisoId, hallado.s.cliente.id);
}

/** Le manda la promo con descuento. Lo que se promete se cumple: queda guardado para su próximo lavado. */
function mandarPromo(e: Estado, local: LocalId, cliente: Cliente, tipo: Contacto["tipo"]): Estado {
  const descuento = Math.max(cliente.descuento ?? 0, DESCUENTO_RECONTACTO);
  const texto = mensajes.promoRecontacto(cliente, delLocal(e, local).seguimiento.textoPromo, descuento);
  const marcado = cambiarCliente(e, cliente.id, { descuento, promoEn: e.ahora });
  return anotarContacto(escribir(marcado, local, cliente.id, { de: "bot", texto }), local, cliente.id, tipo);
}

export function mandarPromoRecontacto(e: Estado, local: LocalId, avisoId: string): Estado {
  const hallado = delAviso(e, local, avisoId, "recontactar");
  if (!hallado) return e;
  return cerrar(mandarPromo(pasarUnMinuto(e), local, hallado.s.cliente, "recontacto"), local, avisoId, hallado.s.cliente.id);
}

/** Le escribe una persona del lavadero desde su WhatsApp: abre la conversación y cuenta como recontactado. */
export function escribirle(e: Estado, local: LocalId, avisoId: string): Estado {
  const hallado = delAviso(e, local, avisoId, "recontactar");
  if (!hallado) return e;
  return cerrar(anotarContacto(e, local, hallado.s.cliente.id, "recontacto"), local, avisoId, hallado.s.cliente.id);
}

/** Una campaña puntual a la lista de perdidos del local. Saltea al que recibió otro mensaje de venta hace poco. */
export function mandarAPerdidos(e: Estado, local: LocalId): Estado {
  const lista = perdidos(e, local).filter((s) => puedeContactar(e, local, s.cliente.id));
  if (lista.length === 0) return e;
  const enviada = lista.reduce((x, s) => mandarPromo(x, local, s.cliente, "promo"), pasarUnMinuto(e));
  return cambiarLocal(enviada, local, { clienteActivo: lista[0].cliente.id });
}

export type Resultado = { recontactados: number; volvieron: number; facturado: number };

/**
 * De los que este local recontactó (recordatorio o recontacto) en los últimos
 * 30 días: cuántos volvieron a este local y lo que facturaron ahí después.
 */
export function resultadoDelMes(e: Estado, local: LocalId): Resultado {
  const primero = new Map<string, number>();
  for (const c of delLocal(e, local).contactos) {
    if ((c.tipo === "recordatorio" || c.tipo === "recontacto") && e.ahora - c.hora <= 30 * DIA && c.hora < (primero.get(c.clienteId) ?? Infinity)) {
      primero.set(c.clienteId, c.hora);
    }
  }
  const despues = (l: Lavado) => l.local === local && l.entro > (primero.get(l.clienteId) ?? Infinity);
  return {
    recontactados: primero.size,
    volvieron: new Set(e.lavados.filter(despues).map((l) => l.clienteId)).size,
    facturado: e.lavados.filter((l) => despues(l) && l.listo !== null).reduce((t, l) => t + l.importe, 0),
  };
}

export type DatosSeguimiento = Record<"diasPrimeraVez" | "diasRecontactar" | "diasPerdido" | "diasEntreMensajes" | "textoRecordatorio" | "textoPromo", string> & {
  automatico: boolean;
};
export type ErroresSeguimiento = Partial<Record<keyof DatosSeguimiento, string>>;

const RANGOS = {
  diasPrimeraVez: [1, 365],
  diasRecontactar: [1, 180],
  diasPerdido: [30, 730],
  diasEntreMensajes: [1, 60],
} as const;

/** Los plazos son días enteros dentro de su rango; los textos no quedan vacíos. */
export function editarSeguimiento(
  e: Estado,
  local: LocalId,
  datos: DatosSeguimiento,
): { ok: true; estado: Estado } | { ok: false; errores: ErroresSeguimiento } {
  const errores: ErroresSeguimiento = {};
  const dias = {} as Record<keyof typeof RANGOS, number>;
  for (const campo of Object.keys(RANGOS) as (keyof typeof RANGOS)[]) {
    const [min, max] = RANGOS[campo];
    const texto = datos[campo].trim();
    const n = Number(texto);
    if (!/^\d+$/.test(texto) || n < min || n > max) errores[campo] = `Días enteros, de ${min} a ${max}.`;
    else dias[campo] = n;
  }
  const textoRecordatorio = datos.textoRecordatorio.trim().slice(0, 500);
  const textoPromo = datos.textoPromo.trim().slice(0, 500);
  if (textoRecordatorio === "") errores.textoRecordatorio = "Escribí el mensaje.";
  if (textoPromo === "") errores.textoPromo = "Escribí el mensaje.";
  if (Object.keys(errores).length > 0) return { ok: false, errores };
  const seguimiento: AjustesSeguimiento = { ...dias, automatico: datos.automatico, textoRecordatorio, textoPromo };
  return { ok: true, estado: cambiarLocal(e, local, { seguimiento }) };
}
