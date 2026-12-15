import { contestarConsulta } from "../consultar";
import { DIA, MINUTO, diaSemana, inicioDelDia } from "../formato";
import { interpretarCliente } from "../interprete";
import * as mensajes from "../mensajes";
import { AGENDA_INICIAL, AVISO_LISTO_ORIGINAL, CATALOGO_INICIAL, LOCALES, NEGOCIO, SEGUIMIENTO_INICIAL } from "../negocio";
import type { Aviso, Cliente, Contacto, Lavado, LocalId, Mensaje } from "../tipos";

/**
 * Los chats de la semilla salen de su propia historia (S9): el aviso de listo
 * de cada lavado, los recordatorios del seguimiento, una promo y lo que
 * contestó cada uno, con la respuesta del bot al minuto. En el Local 1 quedan
 * los tres flujos para mostrar: Paula (c8) puede reservar, Vanina (c14)
 * preguntó dos cosas (una la contestó el bot, la otra espera al encargado), y
 * Lucía (c10) puede pedir la BAJA.
 */
export type Recordado = { cliente: Cliente; local: LocalId; hora: number; dias: number };
export type Actividad = { chats: Record<string, Mensaje[]>; contactos: Contacto[]; avisos: Aviso[] };

/** A qué hora le salió el recordatorio al no habitual `i`: el seguimiento no los manda todos juntos. */
export const horaDelRecordatorio = (i: number) => (9 * 60 + 20 + ((i * 47) % 290)) * MINUTO;

/** Los últimos avisos de listo de cada chat: los de antes ya no se leen. */
const LISTOS_POR_CHAT = 3;
const GRACIAS = ["Gracias", "Genial, gracias", "Perfecto, gracias", "Mil gracias"];
/** Vanina: el bot sabe contestar la primera con el catálogo; la segunda no está y va al encargado (T9). */
const PREGUNTA = "¿Hacen limpieza de tapizado?";
const SIN_RESPUESTA = "¿Y arreglan rayones?";
/** Los perdidos a los que el local les mandó «Traé tu auto». */
const CON_PROMO = ["c10", "c11"];

type Borrador = Omit<Mensaje, "id"> & { local: LocalId; clienteId: string };

export function crearActividad(
  hoy: number,
  ahora: number,
  clientes: Cliente[],
  lavados: Lavado[],
  recordados: Recordado[],
  reservas: Record<LocalId, Aviso[]>,
): Record<LocalId, Actividad> {
  const dichos: Borrador[] = [];
  const contactos: Record<LocalId, Contacto[]> = { 1: [], 2: [] };
  const avisos: Record<LocalId, Aviso[]> = { 1: [], 2: [] };
  const decir = (local: LocalId, clienteId: string, de: Mensaje["de"], texto: string, hora: number) =>
    dichos.push({ local, clienteId, de, texto, hora });
  /** El cliente escribe y el bot le contesta al minuto. */
  const charla = (local: LocalId, clienteId: string, pide: string, contesta: string, hora: number) => {
    decir(local, clienteId, "cliente", pide, hora);
    decir(local, clienteId, "bot", contesta, hora + MINUTO);
  };
  const n = (c: Cliente) => Number(c.id.slice(1));

  for (const local of LOCALES) {
    for (const c of clientes) {
      const listos = lavados
        .filter((l) => l.local === local && l.clienteId === c.id && l.listo !== null && l.listo <= ahora)
        .sort((x, y) => (x.listo ?? 0) - (y.listo ?? 0))
        .slice(-LISTOS_POR_CHAT);
      for (const l of listos) decir(local, c.id, "bot", mensajes.autoListo(c, l, AVISO_LISTO_ORIGINAL, CATALOGO_INICIAL, NEGOCIO), l.listo ?? 0);
      // Uno de cada tres agradece el último aviso, unos minutos después.
      const gracias = (listos.at(-1)?.listo ?? ahora) + (4 + (n(c) % 9)) * MINUTO;
      if (n(c) % 3 === 1 && gracias + MINUTO <= ahora) charla(local, c.id, GRACIAS[n(c) % 4], mensajes.deNada, gracias);
    }
    // Reservaron ayer a la noche por WhatsApp: «Mañana a las 18».
    for (const a of reservas[local]) {
      if (!a.reserva) continue;
      const pide = `Mañana a las ${a.reserva.minutos / 60}`;
      charla(local, a.clienteId, pide, mensajes.reservaConfirmada(a.reserva.dia, a.reserva.minutos, local, null), a.hora);
    }
  }

  for (const r of recordados) {
    const texto = mensajes.recordatorio(r.cliente, SEGUIMIENTO_INICIAL.textoRecordatorio, r.dias, r.cliente.autos[0], NEGOCIO);
    decir(r.local, r.cliente.id, "bot", texto, r.hora);
    contactos[r.local].push({ clienteId: r.cliente.id, tipo: "recordatorio", hora: r.hora });
    // Los que volvieron contestaron el recordatorio y reservaron el día que vinieron.
    const vino = lavados.filter((l) => l.clienteId === r.cliente.id && l.local === r.local && l.entro > r.hora).sort((x, y) => x.entro - y.entro)[0];
    const contesta = r.hora + (25 + ((n(r.cliente) * 7) % 40)) * MINUTO;
    const dia = vino ? inicioDelDia(vino.entro) : 0;
    const faltan = (dia - inicioDelDia(contesta)) / DIA;
    if (!vino || faltan < 1 || faltan > 6) continue;
    const horas = Math.floor((vino.entro - dia) / (60 * MINUTO));
    const pide = `${faltan === 1 ? "Mañana" : `El ${diaSemana(dia)}`} a las ${horas}`;
    charla(r.local, r.cliente.id, pide, mensajes.reservaConfirmada(dia, horas * 60, r.local, null), contesta);
  }

  CON_PROMO.forEach((id, k) => {
    const c = clientes.find((x) => x.id === id);
    if (!c) return;
    const local: LocalId = n(c) % 2 === 0 ? 1 : 2;
    const hora = hoy - 12 * DIA + (19 * 60 + 5 + k * 16) * MINUTO;
    decir(local, id, "bot", mensajes.traeTuAuto(c, local, NEGOCIO, AGENDA_INICIAL), hora);
    contactos[local].push({ clienteId: id, tipo: "promo", hora });
  });

  // Vanina preguntó algo que el bot contesta con el catálogo, y después algo que no sabe: lo atiende el encargado.
  const pregunta = hoy + (16 * 60 + 48) * MINUTO;
  const otra = pregunta + 4 * MINUTO;
  if (otra + MINUTO <= ahora) {
    const consulta = interpretarCliente(PREGUNTA, pregunta);
    const datos = { catalogo: CATALOGO_INICIAL, agenda: AGENDA_INICIAL };
    const contesta = consulta.tipo === "consulta" ? contestarConsulta(datos, 1, consulta) : null;
    charla(1, "c14", PREGUNTA, contesta ?? mensajes.paseAPersona, pregunta);
    charla(1, "c14", SIN_RESPUESTA, mensajes.paseAPersona, otra);
    avisos[1].push({ id: "ap-c14", clienteId: "c14", tipo: "persona", texto: SIN_RESPUESTA, hora: otra, resuelto: false });
  }

  return armar(dichos, contactos, avisos);
}

/** Todo junto y en orden: el id lleva el orden en que se escribió, antes de los mensajes de la demo (`m0`, `m1`…). */
function armar(dichos: Borrador[], contactos: Record<LocalId, Contacto[]>, avisos: Record<LocalId, Aviso[]>) {
  const enOrden = dichos.map((m, k) => ({ m, k })).sort((x, y) => x.m.hora - y.m.hora || x.k - y.k);
  const de = (local: LocalId): Actividad => {
    const chats: Record<string, Mensaje[]> = {};
    enOrden.forEach(({ m: { local: l, clienteId, ...m } }, i) => {
      if (l === local) (chats[clienteId] ??= []).push({ ...m, id: `m-${enOrden.length - i}` });
    });
    return { chats, contactos: contactos[local].toSorted((x, y) => x.hora - y.hora), avisos: avisos[local] };
  };
  return { 1: de(1), 2: de(2) };
}
