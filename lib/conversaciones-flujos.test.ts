import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { avisarPromo, destinatariosDelLocal } from "./acciones";
import { turnoDe } from "./agenda";
import { recibirDeCliente, responderAviso } from "./bot";
import { chatDe, conversaciones } from "./consultas";
import { DIA } from "./formato";
import { crearSemilla } from "./semilla";
import type { Estado, LocalId } from "./tipos";
import { reservan } from "./pruebas/cupos";

/** Martes 8/12/2026, 17:30. Los tres flujos de Conversaciones, con los clientes del Local 1 de la semilla (S9). */
const HOY = Date.UTC(2026, 11, 8);
const SABADO = HOY + 4 * DIA;
const e = crearSemilla(HOY);
const ultimo = (x: Estado, local: LocalId, id: string) => chatDe(x, local, id).at(-1);
const reservasDe = (x: Estado, local: LocalId, id: string) => x.locales[local].avisos.filter((a) => a.tipo === "reserva" && a.clienteId === id);

describe("reserva: Paula contesta el recordatorio (S9 con S2)", () => {
  it("la semilla la deja con el recordatorio sin contestar", () => {
    expect(ultimo(e, 1, "c8")).toMatchObject({ de: "bot" });
    expect(ultimo(e, 1, "c8")?.texto).toContain("Hace ");
  });

  it("«Sábado a la mañana en el local 2» reserva en el Local 2, ocupa el cupo y el aviso va al Local 2", () => {
    const r = recibirDeCliente(e, 1, "c8", "Sábado a la mañana en el local 2");
    expect(ultimo(r, 1, "c8")?.texto).toBe("¡Listo! Te espero el sábado 12/12 a las 10:00 en Local 2. 🙌");
    expect(reservasDe(r, 1, "c8")).toEqual([]);
    expect(reservasDe(r, 2, "c8").map((a) => a.texto)).toEqual([
      "Viene el sábado 12/12 a las 10:00 a Local 2 (escribió al WhatsApp de Local 1). Quedan 2 lugares a las 10.",
    ]);
    expect(turnoDe(r, 2, SABADO, 10).ocupados).toBe(1);
    expect(conversaciones(r, 1)[0]).toMatchObject({ cliente: { id: "c8" }, espera: false });
  });

  it("con el sábado a las 10 lleno en el Local 2, ofrece el Local 1 y «sí» reserva ahí", () => {
    const lleno = reservan(e, 2, 3, "el sábado a las 10");
    const ofrecido = recibirDeCliente(lleno, 1, "c8", "Sábado a la mañana en el local 2");
    expect(ultimo(ofrecido, 1, "c8")?.texto).toBe("A las 10 ya estamos completos en Local 2. En Local 1 hay lugar a las 10, ¿te sirve?");
    expect(reservasDe(ofrecido, 2, "c8")).toEqual([]);
    const r = recibirDeCliente(ofrecido, 1, "c8", "sí");
    expect(ultimo(r, 1, "c8")?.texto).toBe("¡Listo! Te espero el sábado 12/12 a las 10:00 en Local 1. 🙌");
    expect(reservasDe(r, 1, "c8")).toHaveLength(1);
    expect(turnoDe(r, 2, SABADO, 10).ocupados).toBe(3);
  });

  it("«en el local 2» sin día: pregunta el día y no se olvida del local", () => {
    const pregunta = recibirDeCliente(e, 1, "c8", "en el local 2");
    expect(ultimo(pregunta, 1, "c8")?.texto).toBe("¡Buenísimo! ¿Qué día te queda bien?");
    const r = recibirDeCliente(pregunta, 1, "c8", "el sábado a las 11");
    expect(reservasDe(r, 2, "c8")).toHaveLength(1);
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

  it("el encargado contesta, el aviso se cierra y ella reserva", () => {
    const contestado = responderAviso(e, 1, aviso?.id ?? "", "Los rayones chicos sí, con un pulido. ¿Te reservo un lugar?");
    expect(ultimo(contestado, 1, "c14")).toMatchObject({ de: "encargado" });
    expect(contestado.locales[1].avisos.find((a) => a.id === aviso?.id)?.resuelto).toBe(true);
    const r = recibirDeCliente(contestado, 1, "c14", "El jueves a la tarde");
    expect(ultimo(r, 1, "c14")?.texto).toBe("¡Listo! Te espero el jueves 10/12 a las 16:00 en Local 1. 🙌");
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
