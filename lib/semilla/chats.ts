import { DIA, MINUTO, diaSemana, inicioDelDia } from "../formato";
import * as mensajes from "../mensajes";
import { AVISO_LISTO_ORIGINAL, CATALOGO_INICIAL, HORARIO_INICIAL, LOCALES, NEGOCIO, SEGUIMIENTO_INICIAL, nombreDeArranque } from "../negocio";
import type { Aviso, Cliente, Contacto, Lavado, LocalId, Mensaje } from "../tipos";

/**
 * Los chats de la semilla salen de su propia historia (S9): el aviso de listo
 * de cada lavado, los recordatorios del seguimiento, una promo y lo que
 * contestó cada uno. Nadie contesta solo (S14): lo que se respondió lo escribió
 * el encargado. Quedan esperando Vanina (c14, pregunta un precio) y Lucía (c10,
 * pidió la BAJA, con su aviso) en el Local 1, y Sergio (c11) en el Local 2.
 */
export type Recordado = { cliente: Cliente; local: LocalId; hora: number; dias: number };
export type Actividad = { chats: Record<string, Mensaje[]>; contactos: Contacto[]; avisos: Aviso[] };

/** A qué hora le salió el recordatorio al no habitual `i`: el seguimiento no los manda todos juntos. */
export const horaDelRecordatorio = (i: number) => (9 * 60 + 20 + ((i * 47) % 290)) * MINUTO;

/** Los últimos avisos de listo de cada chat: los de antes ya no se leen. */
const LISTOS_POR_CHAT = 3;
const GRACIAS = ["Gracias", "Genial, gracias", "Perfecto, gracias", "Mil gracias"];
/** Lo que contestó el encargado, a mano, a los que preguntaron si podían ir. */
const PUEDE_VENIR = `¡Sí! Vení cuando quieras: abrimos de ${HORARIO_INICIAL.abre} a ${HORARIO_INICIAL.cierra}, sin turno.`;
/** Los perdidos a los que el local les mandó «Traé tu auto». */
const CON_PROMO = ["c10", "c11"];
/** Hoy, sin contestar todavía: quién, en qué local, a qué hora (minutos) y qué escribió. */
const ESPERAN: { id: string; local: LocalId; minutos: number; texto: string }[] = [
  { id: "c10", local: 1, minutos: 11 * 60 + 2, texto: "BAJA" },
  { id: "c11", local: 2, minutos: 12 * 60 + 37, texto: "¿Hasta qué hora están hoy?" },
  { id: "c14", local: 1, minutos: 16 * 60 + 48, texto: "¿Cuánto sale el premium?" },
];

type Borrador = Omit<Mensaje, "id"> & { local: LocalId; clienteId: string };

export function crearActividad(
  hoy: number,
  ahora: number,
  clientes: Cliente[],
  lavados: Lavado[],
  recordados: Recordado[],
): Record<LocalId, Actividad> {
  const dichos: Borrador[] = [];
  const contactos: Record<LocalId, Contacto[]> = { 1: [], 2: [] };
  const avisos: Record<LocalId, Aviso[]> = { 1: [], 2: [] };
  const decir = (local: LocalId, clienteId: string, de: Mensaje["de"], texto: string, hora: number) =>
    dichos.push({ local, clienteId, de, texto, hora });
  const n = (c: Cliente) => Number(c.id.slice(1));

  for (const local of LOCALES) {
    for (const c of clientes) {
      const listos = lavados
        .filter((l) => l.local === local && l.clienteId === c.id && l.listo !== null && l.listo <= ahora)
        .sort((x, y) => (x.listo ?? 0) - (y.listo ?? 0))
        .slice(-LISTOS_POR_CHAT);
      for (const l of listos) decir(local, c.id, "bot", mensajes.autoListo(c, l, AVISO_LISTO_ORIGINAL, CATALOGO_INICIAL, NEGOCIO, nombreDeArranque(l.local)), l.listo ?? 0);
      // Uno de cada tres agradeció un aviso anterior, unos minutos después. Un «gracias» no necesita respuesta.
      const anterior = listos.at(-2)?.listo;
      if (n(c) % 3 === 1 && anterior) decir(local, c.id, "cliente", GRACIAS[n(c) % 4], anterior + (4 + (n(c) % 9)) * MINUTO);
    }
  }

  for (const r of recordados) {
    const texto = mensajes.recordatorio(r.cliente, SEGUIMIENTO_INICIAL.textoRecordatorio, r.dias, r.cliente.autos[0], NEGOCIO);
    decir(r.local, r.cliente.id, "bot", texto, r.hora);
    contactos[r.local].push({ clienteId: r.cliente.id, tipo: "recordatorio", hora: r.hora });
    // Los que volvieron contestaron el recordatorio preguntando si podían ir el día que vinieron, y les contestó el encargado.
    const vino = lavados.filter((l) => l.clienteId === r.cliente.id && l.local === r.local && l.entro > r.hora).sort((x, y) => x.entro - y.entro)[0];
    const contesta = r.hora + (25 + ((n(r.cliente) * 7) % 40)) * MINUTO;
    const dia = vino ? inicioDelDia(vino.entro) : 0;
    const faltan = (dia - inicioDelDia(contesta)) / DIA;
    if (!vino || faltan < 1 || faltan > 6) continue;
    decir(r.local, r.cliente.id, "cliente", `¿Puedo ir ${faltan === 1 ? "mañana" : `el ${diaSemana(dia)}`}?`, contesta);
    decir(r.local, r.cliente.id, "encargado", PUEDE_VENIR, contesta + (12 + (n(r.cliente) % 15)) * MINUTO);
  }

  CON_PROMO.forEach((id, k) => {
    const c = clientes.find((x) => x.id === id);
    if (!c) return;
    const local: LocalId = n(c) % 2 === 0 ? 1 : 2;
    const hora = hoy - 12 * DIA + (19 * 60 + 5 + k * 16) * MINUTO;
    decir(local, id, "bot", mensajes.traeTuAuto(c, nombreDeArranque(local), NEGOCIO, HORARIO_INICIAL), hora);
    contactos[local].push({ clienteId: id, tipo: "promo", hora });
  });

  for (const { id, local, minutos, texto } of ESPERAN) {
    const hora = hoy + minutos * MINUTO;
    if (hora > ahora) continue;
    decir(local, id, "cliente", texto, hora);
    // La BAJA no se da sola: espera al encargado en Notificaciones.
    if (texto === "BAJA") avisos[local].push({ id: `ab-${id}`, clienteId: id, tipo: "baja", texto, hora, resuelto: false });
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
