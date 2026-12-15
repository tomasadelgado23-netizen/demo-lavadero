import { describe, expect, it } from "vitest";
import { editarHorario, editarServicio, ofrecerServicio } from "./acciones";
import { recibirDeCliente } from "./bot";
import { chatDe } from "./consultas";
import { crearSemilla } from "./semilla";
import type { Estado, LocalId } from "./tipos";

/** Martes 8/12/2026, 17:30. Paula (c8), de la semilla, le escribe al Local 1 (o al 2) (T9). */
const HOY = Date.UTC(2026, 11, 8);
const e = crearSemilla(HOY);
const pregunta = (x: Estado, texto: string, local: LocalId = 1) => recibirDeCliente(x, local, "c8", texto);
const respuesta = (x: Estado, texto: string, local: LocalId = 1) => chatDe(pregunta(x, texto, local), local, "c8").at(-1);
const personas = (x: Estado, local: LocalId) => x.locales[local].avisos.filter((a) => a.clienteId === "c8" && a.tipo === "persona" && !a.resuelto);
const ok = <T extends { ok: boolean }>(r: T) => {
  if (!r.ok) throw new Error("no guardó");
  return (r as T & { estado: Estado }).estado;
};

const PRECIOS =
  "Estos son los lavados de Local 1:\n• Tradicional: $30.000\n• Intermedio: $36.000\n• Premium: $58.000\n• Super premium: $75.000\n\n" +
  "Y se suman a cualquiera: motor $20.000, chasis $25.000, óptica $25.000, detailing $60.000 y recarga de matafuego $20.000.\n\nVení cuando quieras: no hace falta turno, te atendemos por orden de llegada.";

describe("el bot contesta las consultas comunes con los datos del local (T9)", () => {
  it.each([
    ["¿Qué precios tienen?", PRECIOS],
    ["¿Cuánto sale el premium?", "Premium, $58.000: butacas, cera en la chapa y descontaminado de plásticos.\n\nVení cuando quieras: no hace falta turno, te atendemos por orden de llegada."],
    ["cuanto cuesta el super premium", "Super premium, $75.000: todo el premium, más cielo raso y piso.\n\nVení cuando quieras: no hace falta turno, te atendemos por orden de llegada."],
    [
      "¿Hacen limpieza de tapizado?",
      "Sí, lo hacemos:\n• Intermedio, $36.000: lavado y butacas, o lavado y descontaminado de plásticos.\n" +
        "• Premium, $58.000: butacas, cera en la chapa y descontaminado de plásticos.\n\nVení cuando quieras: no hace falta turno, te atendemos por orden de llegada.",
    ],
    ["¿Lavan el motor?", "Sí, lo hacemos:\n• Motor, $20.000: se suma a cualquier lavado.\n\nVení cuando quieras: no hace falta turno, te atendemos por orden de llegada."],
    ["¿A qué hora abren?", "En Local 1 atendemos de lunes a sábado, de 9 a 19. Los domingos cerramos.\n\nVení cuando quieras: no hace falta turno, te atendemos por orden de llegada."],
    ["¿Dónde quedan?", "Local 1 está en Av. Colón 1234, Córdoba. Local 2, en Bv. San Juan 850, Córdoba.\n\nVení cuando quieras: no hace falta turno, te atendemos por orden de llegada."],
    ["¿Aceptan tarjeta?", "Aceptamos efectivo, transferencia, crédito y débito. Se paga al retirar el auto.\n\nVení cuando quieras: no hace falta turno, te atendemos por orden de llegada."],
    ["¿Cuánto tarda el premium?", "El Premium lleva unos 50 minutos.\n\nVení cuando quieras: no hace falta turno, te atendemos por orden de llegada."],
    [
      "¿Cuánto tardan?",
      "Depende del lavado:\n• Tradicional: unos 30 minutos\n• Intermedio: unos 40 minutos\n• Premium: unos 50 minutos\n• Super premium: una hora\n\nVení cuando quieras: no hace falta turno, te atendemos por orden de llegada.",
    ],
    [
      "¿Dónde están y hasta qué hora atienden?",
      "En Local 1 atendemos de lunes a sábado, de 9 a 19. Los domingos cerramos.\n\n" +
        "Local 1 está en Av. Colón 1234, Córdoba. Local 2, en Bv. San Juan 850, Córdoba.\n\nVení cuando quieras: no hace falta turno, te atendemos por orden de llegada.",
    ],
    ["Hola", "¡Hola! Te cuento precios, horarios y dónde estamos. ¿Qué necesitás?"],
  ])("«%s»", (texto, esperada) => {
    const r = pregunta(e, texto);
    expect(chatDe(r, 1, "c8").at(-1)).toMatchObject({ de: "bot", texto: esperada });
    expect(personas(r, 1)).toEqual([]);
    expect(r.locales[1].avisos).toEqual(e.locales[1].avisos);
  });

  it("contesta con el local al que escribió: la dirección propia primero", () => {
    expect(respuesta(e, "¿Dónde quedan?", 2)?.texto).toBe(
      "Local 2 está en Bv. San Juan 850, Córdoba. Local 1, en Av. Colón 1234, Córdoba.\n\nVení cuando quieras: no hace falta turno, te atendemos por orden de llegada.",
    );
  });

  it("usa el catálogo y el horario de ese local: precio cambiado, servicio que no ofrece, otro horario", () => {
    const cambiado = ok(editarServicio(e, 2, "premium", { nombre: "Premium", descripcion: "Con cera.", precio: "60.000" }));
    const sinSuper = ok(ofrecerServicio(cambiado, 2, "superPremium", false));
    const agenda = ok(editarHorario(sinSuper, 2, { abre: "8", cierra: "20", lugares: "3", cerrados: [0, 1] }));
    expect(respuesta(agenda, "¿Cuánto sale el premium?", 2)?.texto).toBe("Premium, $60.000: con cera.\n\nVení cuando quieras: no hace falta turno, te atendemos por orden de llegada.");
    expect(respuesta(agenda, "¿Cuánto sale el premium?", 1)?.texto).toContain("Premium, $58.000");
    // Si nombra el otro local, contesta con los datos de ese.
    expect(respuesta(agenda, "¿Cuánto sale el premium en el local 2?", 1)?.texto).toContain("Premium, $60.000");
    expect(respuesta(agenda, "precios", 2)?.texto).not.toContain("Super premium");
    expect(respuesta(agenda, "¿Qué horario tienen?", 2)?.texto).toBe(
      "En Local 2 atendemos de martes a sábado, de 8 a 20. Los domingos y lunes cerramos.\n\nVení cuando quieras: no hace falta turno, te atendemos por orden de llegada.",
    );
  });

  it("después de la consulta, «sí» no reserva: dice el horario y que venga (S13)", () => {
    const r = pregunta(pregunta(e, "¿Cuánto sale el premium?"), "sí");
    expect(chatDe(r, 1, "c8").at(-1)?.texto).toMatch(/^¡Dale! En Local 1 atendemos de lunes a sábado, de 9 a 19\./);
  });
});

describe("lo que no está en el catálogo lo contesta una persona", () => {
  it.each(["¿Arreglan rayones?", "¿Hacen polarizado de vidrios?", "me cobraron mal el precio"])("«%s»", (texto) => {
    const r = pregunta(e, texto);
    expect(chatDe(r, 1, "c8").at(-1)?.texto).toBe("Eso prefiero que te lo conteste alguien del lavadero. Ya le avisé, te escribe por acá.");
    expect(personas(r, 1).map((a) => a.texto)).toEqual([texto]);
  });
});

describe("la semilla muestra las dos cosas en el chat de Vanina (c14)", () => {
  const chat = chatDe(e, 1, "c14").slice(-4);

  it("una pregunta contestada por el bot y otra que espera al encargado", () => {
    expect(chat.map((m) => m.de)).toEqual(["cliente", "bot", "cliente", "bot"]);
    expect(chat[0].texto).toBe("¿Hacen limpieza de tapizado?");
    expect(chat[1].texto).toBe(respuesta(e, "¿Hacen limpieza de tapizado?")?.texto);
    expect(chat[2].texto).toBe("¿Y arreglan rayones?");
    expect(chat[3].texto).toBe("Eso prefiero que te lo conteste alguien del lavadero. Ya le avisé, te escribe por acá.");
    const avisos = e.locales[1].avisos.filter((a) => a.clienteId === "c14" && a.tipo === "persona" && !a.resuelto);
    expect(avisos.map((a) => a.texto)).toEqual(["¿Y arreglan rayones?"]);
  });
});
