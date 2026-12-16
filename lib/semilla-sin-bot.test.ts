import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chatDe } from "./consultas";
import { MINUTO } from "./formato";
import { LOCALES } from "./negocio";
import { crearSemilla } from "./semilla";

/** Martes 8/12/2026, 17:30. S14: en la semilla nadie le contesta solo a un cliente. */
const e = crearSemilla(Date.UTC(2026, 11, 8));
const chats = LOCALES.flatMap((l) => Object.entries(e.locales[l].chats).map(([id, chat]) => ({ local: l, id, chat })));
/** Los clientes cuyo último mensaje en ese local es suyo: nadie les contestó. */
const sinContestar = (local: 1 | 2) => chats.filter((c) => c.local === local && c.chat.at(-1)?.de === "cliente").map((c) => c.id).toSorted();

describe("la semilla no tiene respuestas automáticas (S14)", () => {
  it("después de un mensaje del cliente no hay un mensaje automático en la hora siguiente", () => {
    const delCliente = chats.flatMap(({ chat }) => chat.flatMap((m, i) => (m.de === "cliente" ? [[m, chat[i + 1]] as const] : [])));
    expect(delCliente.length).toBeGreaterThan(5);
    for (const [m, siguiente] of delCliente) {
      if (siguiente?.de === "bot") expect(siguiente.hora - m.hora).toBeGreaterThan(60 * MINUTO);
    }
  });

  it("ningún mensaje es una respuesta del asistente", () => {
    const textos = chats.flatMap(({ chat }) => chat.map((m) => m.texto));
    expect(textos.filter((t) => /te escribe por acá|escribime por acá|orden de llegada|Ya le avisé|no te mando más promos/i.test(t))).toEqual([]);
  });

  it("los que preguntaron si podían ir los contestó el encargado, a mano", () => {
    const pidieron = chats.filter(({ chat }) => chat.some((m) => m.de === "cliente" && /^¿Puedo ir /.test(m.texto)));
    expect(pidieron.length).toBeGreaterThan(0);
    for (const { chat } of pidieron) {
      const i = chat.findIndex((m) => m.de === "cliente" && /^¿Puedo ir /.test(m.texto));
      expect(chat[i + 1]?.de).toBe("encargado");
    }
  });

  it("quedan sin contestar: Vanina y Lucía en el Local 1, Sergio en el Local 2", () => {
    expect(sinContestar(1)).toEqual(["c10", "c14"]);
    expect(sinContestar(2)).toEqual(["c11"]);
    expect(chatDe(e, 1, "c14").at(-1)).toMatchObject({ de: "cliente", texto: "¿Cuánto sale el premium?" });
    expect(chatDe(e, 2, "c11").at(-1)).toMatchObject({ de: "cliente" });
  });

  it("Lucía contestó «BAJA» a la promo: el aviso espera al encargado y todavía recibe promos", () => {
    const chat = chatDe(e, 1, "c10");
    expect(chat.at(-2)?.texto).toMatch(/respondé BAJA\.$/);
    expect(chat.at(-1)).toMatchObject({ de: "cliente", texto: "BAJA" });
    const avisos = e.locales[1].avisos.filter((a) => a.tipo === "baja" && !a.resuelto);
    expect(avisos).toEqual([{ id: "ab-c10", clienteId: "c10", tipo: "baja", texto: "BAJA", hora: chat.at(-1)?.hora, resuelto: false }]);
    expect(e.clientes.find((c) => c.id === "c10")?.sinPromos).toBe(false);
  });

  it("los avisos de la semilla son solo de baja, premium, recordatorio o recontactar", () => {
    const tipos = new Set(LOCALES.flatMap((l) => e.locales[l].avisos.map((a) => a.tipo)));
    expect([...tipos].every((t) => ["baja", "premium", "recordatorio", "recontactar"].includes(t))).toBe(true);
  });
});

describe("la pantalla no promete respuestas automáticas (S14)", () => {
  const fuentes = readdirSync("components").map((f) => [f, readFileSync(`components/${f}`, "utf8")] as const);

  it("ningún componente dice que el bot contesta", () => {
    const promete = /\bel bot(?![\wó])|(?<!nadie )(?<!nadie le )contesta solo/i;
    expect(fuentes.filter(([, f]) => promete.test(f)).map(([n]) => n)).toEqual([]);
  });
});
