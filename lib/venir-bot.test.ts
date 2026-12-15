import { describe, expect, it } from "vitest";
import { editarHorario } from "./acciones";
import { recibirDeCliente } from "./bot";
import { chatDe } from "./consultas";
import { interpretarCliente } from "./interprete";
import { crearSemilla } from "./semilla";
import type { Estado, LocalId } from "./tipos";

/** Martes 8/12/2026, 17:30. Paula (c8), de la semilla, le escribe al WhatsApp de un local (S13: el bot no reserva). */
const HOY = Date.UTC(2026, 11, 8);
const e = crearSemilla(HOY);
const escribe = (x: Estado, texto: string, local: LocalId = 1) => recibirDeCliente(x, local, "c8", texto);
const respuesta = (x: Estado, texto: string, local: LocalId = 1) => chatDe(escribe(x, texto, local), local, "c8").at(-1);

const SIN_TURNO = "Vení cuando quieras: no hace falta turno, te atendemos por orden de llegada.";
const HORARIO_1 = "En Local 1 atendemos de lunes a sábado, de 9 a 19. Los domingos cerramos.";

describe("«¿puedo ir…?»: el bot dice el horario y que venga, sin reservar (S13)", () => {
  it("«¿Puedo ir el sábado a la mañana?» contesta el horario y no crea nada", () => {
    const r = escribe(e, "¿Puedo ir el sábado a la mañana?");
    expect(chatDe(r, 1, "c8").at(-1)).toMatchObject({ de: "bot", texto: `¡Dale! ${HORARIO_1}\n\n${SIN_TURNO}` });
    // Ni aviso al equipo, ni nada a medio armar, ni lavados: solo la charla.
    expect(r.locales[1].avisos).toEqual(e.locales[1].avisos);
    expect(r.locales[2]).toEqual(e.locales[2]);
    expect(r.lavados).toEqual(e.lavados);
    expect(Object.keys(r.locales[1]).sort()).toEqual(Object.keys(e.locales[1]).sort());
    expect(Object.keys(r.locales[1])).not.toContain("pendientes");
  });

  it.each(["quiero turno", "mañana a las 10", "¿Tienen lugar mañana?", "¿Me reservás para el jueves?", "dale", "Sí, quiero"])(
    "«%s» → el horario y que venga cuando quiera",
    (texto) => {
      const r = escribe(e, texto);
      expect(chatDe(r, 1, "c8").at(-1)?.texto).toBe(`¡Dale! ${HORARIO_1}\n\n${SIN_TURNO}`);
      expect(r.locales[1].avisos).toEqual(e.locales[1].avisos);
    },
  );

  it("un día que el local no abre lo dice", () => {
    expect(respuesta(e, "¿Puedo ir el domingo?")?.texto).toBe(`El domingo 13/12 estamos cerrados. ${HORARIO_1}\n\n${SIN_TURNO}`);
  });

  it("una hora fuera del horario lo dice", () => {
    expect(respuesta(e, "mañana a las 22")?.texto).toBe(`A esa hora estamos cerrados. ${HORARIO_1}\n\n${SIN_TURNO}`);
  });

  it("usa el horario del local al que escribió, o del que nombra", () => {
    const r = editarHorario(e, 2, { abre: "8", cierra: "20", cerrados: [0, 1], lugares: "3" });
    if (!r.ok) throw new Error("no guardó");
    const horario2 = "En Local 2 atendemos de martes a sábado, de 8 a 20. Los domingos y lunes cerramos.";
    expect(respuesta(r.estado, "¿puedo ir el sábado?", 2)?.texto).toBe(`¡Dale! ${horario2}\n\n${SIN_TURNO}`);
    expect(respuesta(r.estado, "Sábado a la mañana en el local 2", 1)?.texto).toBe(`¡Dale! ${horario2}\n\n${SIN_TURNO}`);
  });

  it("lo que no es querer venir sigue igual: una negación o una queja va a una persona", () => {
    for (const texto of ["no puedo ir el sábado", "quiero cancelar el turno"]) {
      const r = escribe(e, texto);
      expect(r.locales[1].avisos.filter((a) => a.clienteId === "c8" && a.tipo === "persona" && !a.resuelto)).toHaveLength(1);
    }
  });
});

describe("interpretarCliente: querer venir (S13)", () => {
  const AHORA = Date.UTC(2026, 11, 8, 17, 30);
  it.each([
    ["¿puedo ir el sábado a la mañana?", Date.UTC(2026, 11, 12), 600],
    ["quiero turno", null, null],
    ["mañana a las 10", Date.UTC(2026, 11, 9), 600],
    ["en el local 2", null, null],
  ])("%s", (texto, dia, minutos) => {
    expect(interpretarCliente(texto, AHORA)).toEqual({ tipo: "venir", dia, minutos });
  });
});
