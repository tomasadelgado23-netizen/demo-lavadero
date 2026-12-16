import { describe, expect, it } from "vitest";
import { chatDe } from "./consultas";
import { hora } from "./formato";
import { LOCALES } from "./negocio";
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

  it("ningún chat de la semilla confirma o propone una reserva: no hay turnos (S13)", () => {
    for (const { chat } of chats) expect(chat.filter((m) => m.de === "bot" && /reserv|te espero el/i.test(m.texto))).toEqual([]);
  });

  it("Analía contestó el recordatorio preguntando si podía ir, le contestó el encargado y vino: el aviso de listo va después (S14)", () => {
    const chat = chatDe(e, 1, "c12");
    const contesto = chat.findIndex((m) => m.de === "cliente");
    expect(chat[contesto - 1].texto).toContain("Hace ");
    expect(chat[contesto].texto).toMatch(/^¿Puedo ir /);
    expect(chat[contesto + 1]).toMatchObject({ de: "encargado", texto: "¡Sí! Vení cuando quieras: abrimos de 9 a 19, sin turno." });
    expect(chat.slice(contesto + 2).some((m) => m.texto.includes("está listo"))).toBe(true);
  });
});
