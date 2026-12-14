import { avisar, buscarCliente, cambiarCliente, escribir, pasarUnMinuto } from "./cambios";
import { ultimosLavados } from "./consultas";
import { DIA, diasEntre, inicioDelDia } from "./formato";
import * as mensajes from "./mensajes";
import { DESCUENTO_RECONTACTO } from "./negocio";
import type { AjustesSeguimiento, Aviso, Cliente, Contacto, Estado, Lavado } from "./tipos";

/**
 * Seguimiento de los que no vuelven. Cada cliente tiene su ritmo y pasa por
 * etapas que se cuentan desde su última visita: al día, atrasado (le llega un
 * recordatorio suave), para recontactar (el equipo decide) y perdido.
 */

export type Etapa = "alDia" | "atrasado" | "recontactar" | "perdido";
export type Seguimiento = { cliente: Cliente; etapa: Etapa; dias: number; ritmo: number; ultimo: Lavado };

const AVISOS_DEL_SEGUIMIENTO: Aviso["tipo"][] = ["recordatorio", "recontactar"];

/** Cada cuántos días viene: el promedio entre visitas de días distintos. Con una sola, el plazo del dueño. */
export function ritmoDe(e: Estado, clienteId: string): number {
  const dias = [
    ...new Set(e.lavados.filter((l) => l.clienteId === clienteId && l.listo !== null).map((l) => inicioDelDia(l.listo ?? 0))),
  ].sort((a, b) => a - b);
  if (dias.length < 2) return e.seguimiento.diasPrimeraVez;
  return Math.max(1, Math.round((dias.at(-1)! - dias[0]) / DIA / (dias.length - 1)));
}

/** Dónde está el cliente. `null` si no entra al seguimiento: pidió la baja, está adentro o ya reservó. */
export function seguimientoDe(e: Estado, clienteId: string): Seguimiento | null {
  const cliente = buscarCliente(e, clienteId);
  const ultimo = ultimosLavados(e).get(clienteId);
  if (!cliente || cliente.sinPromos || !ultimo?.listo) return null;
  if (e.lavados.some((l) => l.clienteId === clienteId && l.listo === null)) return null;
  if (e.avisos.some((a) => a.clienteId === clienteId && a.tipo === "reserva" && a.hora > ultimo.entro)) return null;
  const s = e.seguimiento;
  const dias = diasEntre(ultimo.listo, e.ahora);
  const ritmo = ritmoDe(e, clienteId);
  const etapa: Etapa =
    dias > s.diasPerdido ? "perdido" : dias > ritmo + s.diasRecontactar ? "recontactar" : dias > ritmo ? "atrasado" : "alDia";
  return { cliente, etapa, dias, ritmo, ultimo };
}

export const seguimientos = (e: Estado): Seguimiento[] =>
  e.clientes.flatMap((c) => seguimientoDe(e, c.id) ?? []).sort((a, b) => b.dias - a.dias);

export const perdidos = (e: Estado) => seguimientos(e).filter((s) => s.etapa === "perdido");

/** Los que se pasaron de su ritmo y todavía se pueden recuperar. Los perdidos van en otra lista. */
export const pasadosDeRitmo = (e: Estado) => seguimientos(e).filter((s) => s.etapa === "atrasado" || s.etapa === "recontactar");

/** Lo que muestra el dueño: los avisos para recontactar que siguen abiertos. */
export const paraRecontactar = (e: Estado) => e.avisos.filter((a) => a.tipo === "recontactar" && !a.resuelto).length;

/** Lo automático espera si le llegó cualquier mensaje de venta hace menos de `diasEntreMensajes`. */
export const puedeContactar = (e: Estado, clienteId: string) =>
  !e.contactos.some((c) => c.clienteId === clienteId && e.ahora - c.hora < e.seguimiento.diasEntreMensajes * DIA);

export const anotarContacto = (e: Estado, clienteId: string, tipo: Contacto["tipo"]): Estado => ({
  ...e,
  contactos: [...e.contactos, { clienteId, tipo, hora: e.ahora }],
});

const desdeLaVisita = (e: Estado, s: Seguimiento) => (a: { clienteId: string; hora: number }) =>
  a.clienteId === s.cliente.id && a.hora > s.ultimo.entro;

const resolver = (e: Estado, que: (a: Aviso) => boolean): Estado => ({
  ...e,
  avisos: e.avisos.map((a) => (!a.resuelto && que(a) ? { ...a, resuelto: true } : a)),
});

/** Volvió o reservó: los avisos del seguimiento de ese cliente desaparecen. */
export const cortarSeguimiento = (e: Estado, clienteId: string): Estado =>
  resolver(e, (a) => a.clienteId === clienteId && AVISOS_DEL_SEGUIMIENTO.includes(a.tipo));

export const textoDelAviso = (tipo: "recordatorio" | "recontactar", s: Seguimiento) =>
  (tipo === "recordatorio" ? mensajes.avisoRecordatorio : mensajes.avisoRecontactar)(s.cliente, s.ultimo.patente, s.dias, s.ritmo);

function mandarRecordatorio(e: Estado, s: Seguimiento): Estado {
  const texto = mensajes.recordatorio(s.cliente, e.seguimiento.textoRecordatorio, s.dias, s.ultimo.patente);
  return anotarContacto(escribir(e, s.cliente.id, { de: "bot", texto }), s.cliente.id, "recordatorio");
}

/** Lo que pasa con cada cliente al adelantar el reloj. Un solo mensaje automático por etapa. */
export function seguir(e: Estado): Estado {
  return alDia(seguimientos(e).reduce((x, s) => {
    const desde = desdeLaVisita(x, s);
    const delSeguimiento = (tipo: Aviso["tipo"]) => (a: Aviso) => a.tipo === tipo && desde(a);
    if (s.etapa === "perdido") return cortarSeguimiento(x, s.cliente.id);
    if (s.etapa === "recontactar") {
      const sinRecordatorio = resolver(x, delSeguimiento("recordatorio"));
      if (x.avisos.some(delSeguimiento("recontactar"))) return sinRecordatorio;
      return avisar(sinRecordatorio, { clienteId: s.cliente.id, tipo: "recontactar", texto: textoDelAviso("recontactar", s) });
    }
    if (s.etapa !== "atrasado") return x;
    const recordado = x.contactos.some((c) => c.tipo === "recordatorio" && desde(c));
    if (recordado || x.avisos.some(delSeguimiento("recordatorio"))) return x;
    if (!x.seguimiento.automatico) {
      return avisar(x, { clienteId: s.cliente.id, tipo: "recordatorio", texto: textoDelAviso("recordatorio", s) });
    }
    // Nunca de todo la misma semana: ni con otro mensaje reciente ni con el premium por ofrecer.
    const premium = x.avisos.some((a) => a.clienteId === s.cliente.id && a.tipo === "premium" && !a.resuelto);
    return premium || !puedeContactar(x, s.cliente.id) ? x : mandarRecordatorio(x, s);
  }, e));
}

/** Los avisos abiertos del seguimiento cuentan los días de hoy, no los del día en que se crearon. */
function alDia(e: Estado): Estado {
  return {
    ...e,
    avisos: e.avisos.map((a) => {
      if (a.resuelto || (a.tipo !== "recordatorio" && a.tipo !== "recontactar")) return a;
      const s = seguimientoDe(e, a.clienteId);
      return s ? { ...a, texto: textoDelAviso(a.tipo, s) } : a;
    }),
  };
}

/** El aviso abierto y dónde está su cliente, o nada si ya no corresponde. */
function delAviso(e: Estado, avisoId: string, tipo: Aviso["tipo"]) {
  const aviso = e.avisos.find((a) => a.id === avisoId && a.tipo === tipo && !a.resuelto);
  const s = aviso && seguimientoDe(e, aviso.clienteId);
  return aviso && s ? { aviso, s } : null;
}

const cerrar = (e: Estado, avisoId: string, clienteId: string): Estado => ({
  ...resolver(e, (a) => a.id === avisoId),
  clienteActivo: clienteId,
});

/** El dueño aprobó el recordatorio: sale ahora, aunque haya otro mensaje reciente (lo decidió él). */
export function aprobarRecordatorio(e: Estado, avisoId: string): Estado {
  const hallado = delAviso(e, avisoId, "recordatorio");
  if (!hallado) return e;
  return cerrar(mandarRecordatorio(pasarUnMinuto(e), hallado.s), avisoId, hallado.s.cliente.id);
}

/** Le manda la promo con descuento. Lo que se promete se cumple: queda guardado para su próximo lavado. */
function mandarPromo(e: Estado, cliente: Cliente, tipo: Contacto["tipo"]): Estado {
  const descuento = Math.max(cliente.descuento ?? 0, DESCUENTO_RECONTACTO);
  const texto = mensajes.promoRecontacto(cliente, e.seguimiento.textoPromo, descuento);
  const marcado = cambiarCliente(e, cliente.id, { descuento, promoEn: e.ahora });
  return anotarContacto(escribir(marcado, cliente.id, { de: "bot", texto }), cliente.id, tipo);
}

export function mandarPromoRecontacto(e: Estado, avisoId: string): Estado {
  const hallado = delAviso(e, avisoId, "recontactar");
  if (!hallado) return e;
  return cerrar(mandarPromo(pasarUnMinuto(e), hallado.s.cliente, "recontacto"), avisoId, hallado.s.cliente.id);
}

/** Le escribe una persona del lavadero desde su WhatsApp: abre la conversación y cuenta como recontactado. */
export function escribirle(e: Estado, avisoId: string): Estado {
  const hallado = delAviso(e, avisoId, "recontactar");
  if (!hallado) return e;
  return cerrar(anotarContacto(e, hallado.s.cliente.id, "recontacto"), avisoId, hallado.s.cliente.id);
}

/** Una campaña puntual a la lista de perdidos. Saltea al que recibió otro mensaje de venta hace poco. */
export function mandarAPerdidos(e: Estado): Estado {
  const lista = perdidos(e).filter((s) => puedeContactar(e, s.cliente.id));
  if (lista.length === 0) return e;
  const enviada = lista.reduce((x, s) => mandarPromo(x, s.cliente, "promo"), pasarUnMinuto(e));
  return { ...enviada, clienteActivo: lista[0].cliente.id };
}

export type Resultado = { recontactados: number; volvieron: number; facturado: number };

/** De los que recibieron el recordatorio o un recontacto en los últimos 30 días: cuántos volvieron y lo que facturaron después. */
export function resultadoDelMes(e: Estado): Resultado {
  const primero = new Map<string, number>();
  for (const c of e.contactos) {
    if ((c.tipo === "recordatorio" || c.tipo === "recontacto") && e.ahora - c.hora <= 30 * DIA && c.hora < (primero.get(c.clienteId) ?? Infinity)) {
      primero.set(c.clienteId, c.hora);
    }
  }
  const despues = (l: Lavado) => l.entro > (primero.get(l.clienteId) ?? Infinity);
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
  return { ok: true, estado: { ...e, seguimiento } };
}
