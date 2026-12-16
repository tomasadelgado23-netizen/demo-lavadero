import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { avisarPromo, destinatariosDelLocal } from "./acciones";
import { darDeBaja, recibirDeCliente } from "./bot";
import { chatDe } from "./consultas";
import { crearSemilla } from "./semilla";
import type { Estado, LocalId } from "./tipos";

/** Martes 8/12/2026, 17:30. Lo que llega del cliente, con los clientes del Local 1 de la semilla (S9, S14). Sin chats en pantalla (S22). */
const HOY = Date.UTC(2026, 11, 8);
const e = crearSemilla(HOY);
const ultimo = (x: Estado, local: LocalId, id: string) => chatDe(x, local, id).at(-1);

describe("«¿puedo ir?»: Paula contesta el recordatorio y nadie le contesta solo (S14)", () => {
  it("la semilla la deja con el recordatorio sin contestar, que no ofrece reservar", () => {
    expect(ultimo(e, 1, "c8")).toMatchObject({ de: "bot" });
    expect(ultimo(e, 1, "c8")?.texto).toContain("Hace ");
    expect(ultimo(e, 1, "c8")?.texto).not.toMatch(/reserv/i);
  });

  it("«¿Puedo ir el sábado a la mañana?» queda en su chat, sin avisos ni respuesta", () => {
    const r = recibirDeCliente(e, 1, "c8", "¿Puedo ir el sábado a la mañana?");
    expect(ultimo(r, 1, "c8")).toMatchObject({ de: "cliente", texto: "¿Puedo ir el sábado a la mañana?" });
    expect(r.locales[1].avisos).toEqual(e.locales[1].avisos);
    expect(r.locales[2].avisos).toEqual(e.locales[2].avisos);
  });
});

describe("consulta: Vanina pregunta un precio", () => {
  it("la semilla la deja sin respuesta automática", () => {
    expect(ultimo(e, 1, "c14")).toMatchObject({ de: "cliente", texto: "¿Cuánto sale el premium?" });
  });
});

describe("baja: Lucía contestó la promo con «BAJA»", () => {
  const aviso = e.locales[1].avisos.find((a) => a.clienteId === "c10" && a.tipo === "baja" && !a.resuelto);

  it("la semilla le mandó «Traé tu auto», con la baja al pie, y el aviso espera al encargado", () => {
    expect(chatDe(e, 1, "c10").at(-2)?.texto).toMatch(/Te esperamos en Lavadero, Local 1[\s\S]*respondé BAJA\.$/);
    expect(aviso?.texto).toBe("BAJA");
    expect(destinatariosDelLocal(e, 1).map((c) => c.id)).toContain("c10");
  });

  it("«Dar de baja» la saca de las promos de los dos locales, sin escribirle", () => {
    const r = darDeBaja(e, 1, aviso?.id ?? "");
    expect(chatDe(r, 1, "c10")).toEqual(chatDe(e, 1, "c10"));
    expect(r.clientes.find((c) => c.id === "c10")?.sinPromos).toBe(true);
    expect(destinatariosDelLocal(r, 1).map((c) => c.id)).not.toContain("c10");
    const largo = chatDe(r, 1, "c10").length;
    expect(chatDe(avisarPromo(r, 1, "traeTuAuto"), 1, "c10")).toHaveLength(largo);
  });
});

describe("lo que dice la demo es honesto (S9)", () => {
  const fuentes = readdirSync("components").map((f) => readFileSync(`components/${f}`, "utf8"));

  it("ningún texto dice que se mandó o llegó un WhatsApp: en la demo no sale solo", () => {
    expect(fuentes.filter((f) => /enviad[oa]|le lleg[óo] el (reporte|recordatorio)/i.test(f))).toEqual([]);
  });
});
