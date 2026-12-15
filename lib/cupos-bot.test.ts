import { describe, expect, it } from "vitest";
import { editarAgenda } from "./acciones";
import { turnoDe } from "./agenda";
import { recibirDeCliente } from "./bot";
import { chatDe } from "./consultas";
import { crearSemilla } from "./semilla";
import { HOY, MANANA, base, juanEscribe, reservan, reservasDe, ultimoDeJuan } from "./pruebas/cupos";

describe("el bot respeta los cupos (S2, cupos.md «Decidido»)", () => {
  it("con el turno lleno no confirma y ofrece el otro local a la misma hora", () => {
    const lleno = reservan(base(), 2, 3, "mañana a las 10");
    const r = juanEscribe(lleno, "mañana a las 10");
    expect(ultimoDeJuan(r)).toBe("A las 10 ya estamos completos en Local 2. En Local 1 hay lugar a las 10, ¿te sirve?");
    expect(reservasDe(r, 1, "juan")).toEqual([]);
    expect(reservasDe(r, 2, "juan")).toEqual([]);
  });

  it("«sí» confirma la oferta en el otro local: la reserva y el aviso van a ese local, el chat sigue en el número que escribió", () => {
    const ofrecido = juanEscribe(reservan(base(), 2, 3, "mañana a las 10"), "mañana a las 10");
    const r = juanEscribe(ofrecido, "sí");
    expect(ultimoDeJuan(r)).toMatch(/^¡Listo! Te espero el miércoles 9\/12 a las 10:00 en Local 1/);
    expect(reservasDe(r, 2, "juan")).toEqual([]);
    expect(reservasDe(r, 1, "juan")).toHaveLength(1);
    expect(reservasDe(r, 1, "juan")[0].texto).toBe(
      "Viene el miércoles 9/12 a las 10:00 a Local 1 (escribió al WhatsApp de Local 2). Quedan 2 lugares a las 10.",
    );
    expect(turnoDe(r, 1, MANANA, 10).ocupados).toBe(1);
    expect(chatDe(r, 1, "juan")).toEqual([]);
  });

  it("con los dos locales llenos ofrece el próximo turno libre de su local, y «sí» lo confirma", () => {
    const llenos = reservan(reservan(base(), 2, 3, "mañana a las 10"), 1, 3, "mañana a las 10");
    const ofrecido = juanEscribe(llenos, "mañana a las 10");
    expect(ultimoDeJuan(ofrecido)).toBe("A las 10 ya estamos completos en Local 2 y en Local 1. ¿Te sirve a las 11?");
    const r = juanEscribe(ofrecido, "dale");
    expect(ultimoDeJuan(r)).toMatch(/miércoles 9\/12 a las 11:00 en Local 2/);
    expect(reservasDe(r, 2, "juan")).toHaveLength(1);
  });

  it("si el último turno del día está lleno en los dos, ofrece el primero del próximo día abierto", () => {
    const llenos = reservan(reservan(base(), 2, 3, "mañana a las 18"), 1, 3, "mañana a las 18");
    const r = juanEscribe(llenos, "mañana a las 18");
    expect(ultimoDeJuan(r)).toBe("A las 18 ya estamos completos en Local 2 y en Local 1. ¿Te sirve el jueves 10/12 a las 9?");
  });

  it("«no» a la oferta no reserva nada", () => {
    const ofrecido = juanEscribe(reservan(base(), 2, 3, "mañana a las 10"), "mañana a las 10");
    const r = juanEscribe(ofrecido, "no");
    expect(reservasDe(r, 1, "juan")).toEqual([]);
    expect(reservasDe(r, 2, "juan")).toEqual([]);
  });

  it("el día cerrado no se reserva", () => {
    const r = juanEscribe(base(), "el domingo a las 10");
    expect(ultimoDeJuan(r)).toBe("El domingo 13/12 estamos cerrados. ¿Qué otro día te queda bien?");
    expect(reservasDe(r, 2, "juan")).toEqual([]);
  });

  it("el horario y los días son de cada local: abrir el domingo o a las 8 en Local 2 deja reservar ahí", () => {
    const cambio = editarAgenda(base(), 2, { abre: "8", cierra: "19", cupo: "3", cerrados: [] });
    if (!cambio.ok) throw new Error("no guardó");
    expect(ultimoDeJuan(juanEscribe(cambio.estado, "el domingo a las 10"))).toMatch(/domingo 13\/12 a las 10:00 en Local 2/);
    expect(ultimoDeJuan(juanEscribe(cambio.estado, "mañana a las 8"))).toMatch(/miércoles 9\/12 a las 08:00 en Local 2/);
    expect(ultimoDeJuan(juanEscribe(base(), "mañana a las 8"))).toBe("A esa hora estamos cerrados: atendemos de 9 a 19. ¿Qué otro horario te sirve?");
  });

  it("el aviso de reserva dice cuántos lugares quedan en ese turno", () => {
    const una = juanEscribe(base(), "mañana a las 10");
    expect(reservasDe(una, 2, "juan")[0].texto).toBe("Viene el miércoles 9/12 a las 10:00 a Local 2. Quedan 2 lugares a las 10.");
    const ultima = juanEscribe(reservan(base(), 2, 2, "mañana a las 10"), "mañana a las 10");
    expect(reservasDe(ultima, 2, "juan")[0].texto).toBe("Viene el miércoles 9/12 a las 10:00 a Local 2. Con esta, a las 10 no quedan lugares.");
  });
});

describe("la semilla muestra los cupos", () => {
  it("hoy a las 18 Local 2 está lleno: el bot ofrece Local 1, y «sí» reserva ahí", () => {
    const e = crearSemilla(HOY);
    expect(turnoDe(e, 2, HOY, 18).ocupados).toBe(3);
    const cliente = e.clientes.find((c) => !c.habitual)?.id ?? "";
    const ofrecido = recibirDeCliente(e, 2, cliente, "hoy a las 18");
    expect(chatDe(ofrecido, 2, cliente).at(-1)?.texto).toBe("A las 18 ya estamos completos en Local 2. En Local 1 hay lugar a las 18, ¿te sirve?");
    const r = recibirDeCliente(ofrecido, 2, cliente, "sí");
    expect(chatDe(r, 2, cliente).at(-1)?.texto).toMatch(/martes 8\/12 a las 18:00 en Local 1/);
  });

  it("un domingo no trae reservas: los dos locales cierran", () => {
    const domingo = Date.UTC(2026, 11, 13);
    const e = crearSemilla(domingo);
    expect([1, 2].flatMap((l) => e.locales[l as 1 | 2].avisos.filter((a) => a.tipo === "reserva"))).toEqual([]);
  });
});
