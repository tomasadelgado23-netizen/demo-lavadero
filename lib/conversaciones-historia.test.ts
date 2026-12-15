import { describe, expect, it } from "vitest";
import { responderAviso } from "./bot";
import { escribir } from "./cambios";
import { chatDe, conversaciones } from "./consultas";
import { DIA, MINUTO, cuandoFue, hora } from "./formato";
import { interpretarCliente } from "./interprete";
import { puedeVenir } from "./mensajes";
import { HORARIO_INICIAL, LOCALES } from "./negocio";
import { crearSemilla } from "./semilla";

/** Martes 8/12/2026, 17:30. */
const HOY = Date.UTC(2026, 11, 8);
const e = crearSemilla(HOY);
const chats = LOCALES.flatMap((l) => Object.entries(e.locales[l].chats).map(([id, chat]) => ({ local: l, id, chat })));
const mensajes = chats.flatMap((c) => c.chat);

describe("la semilla cuenta lo que pasó con cada cliente (S9)", () => {
  it("cada chat va en orden, con horas que suben y ninguna después de ahora", () => {
    for (const { chat } of chats) {
      chat.slice(1).forEach((m, i) => expect(m.hora).toBeGreaterThan(chat[i].hora));
      expect(chat.at(-1)!.hora).toBeLessThanOrEqual(e.ahora);
    }
  });

  it("no salen todos a la misma hora: ninguna hora junta más de un décimo de los mensajes", () => {
    const porHora = new Map<string, number>();
    for (const m of mensajes) porHora.set(hora(m.hora), (porHora.get(hora(m.hora)) ?? 0) + 1);
    expect(porHora.size).toBeGreaterThan(30);
    expect(Math.max(...porHora.values())).toBeLessThan(mensajes.length / 10);
  });

  it("el aviso de listo de cada auto terminado hoy está en su chat, a la hora en que quedó listo", () => {
    const listosHoy = e.lavados.filter((l) => l.listo !== null && l.listo >= HOY);
    expect(listosHoy.length).toBeGreaterThan(10);
    for (const l of listosHoy) {
      const aviso = chatDe(e, l.local, l.clienteId).find((m) => m.hora === l.listo);
      expect(aviso).toMatchObject({ de: "bot" });
      expect(aviso?.texto).toContain(l.patente);
    }
  });

  it("cada recordatorio y cada promo del seguimiento está en el chat a la hora del contacto", () => {
    for (const local of LOCALES) {
      const { contactos } = e.locales[local];
      expect(contactos.length).toBeGreaterThan(0);
      for (const c of contactos) {
        const m = chatDe(e, local, c.clienteId).find((x) => x.hora === c.hora);
        expect(m?.de).toBe("bot");
        expect(m?.texto).toContain("respondé BAJA");
      }
    }
  });

  it("a cada mensaje del cliente el bot le contesta al minuto", () => {
    const delCliente = chats.flatMap(({ chat }) => chat.flatMap((m, i) => (m.de === "cliente" ? [[m, chat[i + 1]] as const] : [])));
    expect(delCliente.length).toBeGreaterThan(5);
    for (const [m, respuesta] of delCliente) expect(respuesta).toMatchObject({ de: "bot", hora: m.hora + MINUTO });
  });

  it("ningún chat de la semilla confirma o propone una reserva: no hay turnos (S13)", () => {
    for (const { chat } of chats) expect(chat.filter((m) => m.de === "bot" && /reserv|te espero el/i.test(m.texto))).toEqual([]);
  });

  it("Analía contestó el recordatorio preguntando si podía ir, el bot le dijo el horario y vino: el aviso de listo va después", () => {
    const chat = chatDe(e, 1, "c12");
    const contesto = chat.findIndex((m) => m.de === "cliente");
    expect(chat[contesto - 1].texto).toContain("Hace ");
    expect(chat[contesto].texto).toMatch(/^¿Puedo ir /);
    const pide = interpretarCliente(chat[contesto].texto, chat[contesto].hora);
    expect(pide.tipo).toBe("venir");
    const dia = pide.tipo === "venir" ? pide.dia : null;
    expect(chat[contesto + 1].texto).toBe(puedeVenir(1, HORARIO_INICIAL, dia, null));
    expect(chat.slice(contesto + 2).some((m) => m.texto.includes("está listo"))).toBe(true);
  });
});

describe("la lista de conversaciones (S9)", () => {
  it("va del último mensaje al más viejo", () => {
    for (const local of LOCALES) {
      const horas = conversaciones(e, local).map((c) => c.ultimo.hora);
      expect(horas).toEqual(horas.toSorted((x, y) => y - x));
    }
  });

  it("marca solo las que esperan respuesta: Vanina preguntó y la pasaron al encargado", () => {
    const lista = conversaciones(e, 1);
    expect(lista.filter((c) => c.espera).map((c) => c.cliente.id)).toEqual(["c14"]);
    expect(conversaciones(e, 2).filter((c) => c.espera)).toEqual([]);
  });

  it("un mensaje del cliente que nadie contestó espera respuesta", () => {
    const x = escribir(e, 1, "c8", { de: "cliente", texto: "Hola" });
    expect(conversaciones(x, 1).find((c) => c.cliente.id === "c8")?.espera).toBe(true);
  });

  it("cuando contesta el encargado, deja de esperar y sube arriba", () => {
    const aviso = e.locales[1].avisos.find((a) => a.clienteId === "c14" && a.tipo === "persona" && !a.resuelto);
    const x = responderAviso(e, 1, aviso?.id ?? "", "Sí, el Intermedio incluye las butacas.");
    expect(conversaciones(x, 1)[0]).toMatchObject({ cliente: { id: "c14" }, espera: false });
  });
});

describe("cuándo fue el último mensaje, como en WhatsApp", () => {
  it("hoy la hora, ayer «ayer», esta semana el día y antes la fecha", () => {
    const ahora = e.ahora;
    expect(cuandoFue(HOY + 16 * 60 * MINUTO + 48 * MINUTO, ahora)).toBe("16:48");
    expect(cuandoFue(HOY - DIA + 20 * 60 * MINUTO, ahora)).toBe("ayer");
    expect(cuandoFue(HOY - 4 * DIA, ahora)).toBe("viernes");
    expect(cuandoFue(HOY - 12 * DIA, ahora)).toBe("26/11");
  });
});
