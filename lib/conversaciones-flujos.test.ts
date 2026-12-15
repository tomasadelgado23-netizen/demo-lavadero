import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { avisarPromo, destinatariosDelLocal } from "./acciones";
import { recibirDeCliente, responderAviso } from "./bot";
import { chatDe, conversaciones } from "./consultas";
import { crearSemilla } from "./semilla";
import type { Estado, LocalId } from "./tipos";

/** Martes 8/12/2026, 17:30. Los tres flujos de Conversaciones, con los clientes del Local 1 de la semilla (S9). */
const HOY = Date.UTC(2026, 11, 8);
const e = crearSemilla(HOY);
const ultimo = (x: Estado, local: LocalId, id: string) => chatDe(x, local, id).at(-1);
const SIN_TURNO = "Vení cuando quieras: no hace falta turno, te atendemos por orden de llegada.";

describe("«¿puedo ir?»: Paula contesta el recordatorio y el bot no reserva (S9 con S13)", () => {
  it("la semilla la deja con el recordatorio sin contestar, que no ofrece reservar", () => {
    expect(ultimo(e, 1, "c8")).toMatchObject({ de: "bot" });
    expect(ultimo(e, 1, "c8")?.texto).toContain("Hace ");
    expect(ultimo(e, 1, "c8")?.texto).not.toMatch(/reserv/i);
  });

  it("«¿Puedo ir el sábado a la mañana?»: el horario y que venga, sin avisos ni nada guardado", () => {
    const r = recibirDeCliente(e, 1, "c8", "¿Puedo ir el sábado a la mañana?");
    expect(ultimo(r, 1, "c8")?.texto).toBe(`¡Dale! En Local 1 atendemos de lunes a sábado, de 9 a 19. Los domingos cerramos.\n\n${SIN_TURNO}`);
    expect(r.locales[1].avisos).toEqual(e.locales[1].avisos);
    expect(r.locales[2].avisos).toEqual(e.locales[2].avisos);
    expect(conversaciones(r, 1)[0]).toMatchObject({ cliente: { id: "c8" }, espera: false });
  });

  it("si nombra el otro local, le dice el horario de ese", () => {
    const r = recibirDeCliente(e, 1, "c8", "Sábado a la mañana en el local 2");
    expect(ultimo(r, 1, "c8")?.texto).toMatch(/^¡Dale! En Local 2 atendemos/);
    expect(r.locales[2].avisos).toEqual(e.locales[2].avisos);
  });
});

describe("consulta: Vanina pregunta por el tapizado y por los rayones", () => {
  const aviso = e.locales[1].avisos.find((a) => a.clienteId === "c14" && a.tipo === "persona" && !a.resuelto);

  it("la semilla la deja esperando al encargado por lo que el bot no sabe, con el aviso en Notificaciones", () => {
    const chat = chatDe(e, 1, "c14");
    expect(chat.at(-2)).toMatchObject({ de: "cliente", texto: "¿Y arreglan rayones?" });
    expect(chat.at(-1)).toMatchObject({ de: "bot", texto: "Eso prefiero que te lo conteste alguien del lavadero. Ya le avisé, te escribe por acá." });
    expect(aviso?.texto).toBe("¿Y arreglan rayones?");
  });

  it("el encargado contesta, el aviso se cierra y ella pregunta si puede ir", () => {
    const contestado = responderAviso(e, 1, aviso?.id ?? "", "Los rayones chicos sí, con un pulido. Traelo cuando quieras.");
    expect(ultimo(contestado, 1, "c14")).toMatchObject({ de: "encargado" });
    expect(contestado.locales[1].avisos.find((a) => a.id === aviso?.id)?.resuelto).toBe(true);
    const r = recibirDeCliente(contestado, 1, "c14", "El jueves a la tarde");
    expect(ultimo(r, 1, "c14")?.texto).toMatch(/^¡Dale! En Local 1 atendemos/);
  });

  it("otra pregunta, de otro cliente, también pasa al encargado y queda esperando", () => {
    const r = recibirDeCliente(e, 1, "c8", "¿Arreglan rayones?");
    expect(r.locales[1].avisos.filter((a) => a.clienteId === "c8" && a.tipo === "persona" && !a.resuelto)).toHaveLength(1);
    expect(conversaciones(r, 1)[0]).toMatchObject({ cliente: { id: "c8" }, espera: true });
  });
});

describe("baja: Lucía contesta la promo", () => {
  it("la semilla le mandó «Traé tu auto», con la baja al pie", () => {
    expect(ultimo(e, 1, "c10")?.texto).toMatch(/Te esperamos en Lavadero, Local 1[\s\S]*respondé BAJA\.$/);
    expect(destinatariosDelLocal(e, 1).map((c) => c.id)).toContain("c10");
  });

  it("«BAJA» la saca de las promos de los dos locales y se lo confirma", () => {
    const r = recibirDeCliente(e, 1, "c10", "BAJA");
    expect(ultimo(r, 1, "c10")?.texto).toBe("Listo, no te mando más promos. Cuando traigas el auto te aviso igual que está listo.");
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

  it("las respuestas del cliente se rotulan como simuladas", () => {
    expect(readFileSync("components/Conversaciones.tsx", "utf8")).toContain("Respuesta simulada del cliente");
  });
});
