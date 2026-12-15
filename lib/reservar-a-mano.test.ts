import { describe, expect, it } from "vitest";
import { adelantarDias, cancelarReserva, cargarAuto, deshacerCancelacion, reservarAMano, type DatosReserva } from "./acciones";
import { agendaDelDia, lugaresLibres, turnoDe } from "./agenda";
import { avisosAbiertos, buscarEnElNegocio, chatDe } from "./consultas";
import { ERROR_PATENTE } from "./patente";
import type { Estado } from "./tipos";
import { HOY, MANANA, base, juanEscribe, reservan, reservasDe, ultimoDeJuan } from "./pruebas/cupos";

const DOMINGO = Date.UTC(2026, 11, 13);
const juan = { id: "juan" };
const pedro = { nombre: "Pedro Nuevo", telefono: "351 555 9999", patente: "ad 456 ef" };

function reservar(e: Estado, datos: Partial<DatosReserva> = {}) {
  const r = reservarAMano(e, { local: 2, dia: MANANA, hora: 10, cliente: juan, ...datos });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r;
}

describe("reservar a mano (S11)", () => {
  it("ocupa un lugar del turno, como una del bot: cuenta en la agenda y en el cupo que mira el bot", () => {
    const { estado, avisoId } = reservar(base());
    expect(turnoDe(estado, 2, MANANA, 10)).toMatchObject({ ocupados: 1, sinReserva: 0, reservas: [{ avisoId, clienteId: "juan", llego: false }] });
    expect(agendaDelDia(estado, 2, MANANA)[1]).toMatchObject({ hora: 10, ocupados: 1 });
    expect(lugaresLibres(estado, 2, MANANA, 10 * 60)).toBe(2);
    // Con dos más por WhatsApp se llena: al cuarto, el bot ya no confirma ahí.
    const lleno = reservan(estado, 2, 2, "mañana a las 10");
    expect(lugaresLibres(lleno, 2, MANANA, 10 * 60)).toBe(0);
    const otro = reservan(lleno, 2, 1, "mañana a las 10");
    expect(Object.values(otro.locales[2].chats).at(-1)?.at(-1)?.texto).toContain("ya estamos completos en Local 2");
  });

  it("queda marcada a mano y no le escribe al cliente: ni chat, ni contacto, ni aviso pendiente", () => {
    const e = base();
    const { estado } = reservar(e);
    expect(reservasDe(estado, 2, "juan")).toMatchObject([
      { tipo: "reserva", resuelto: true, reserva: { dia: MANANA, minutos: 600, revisada: false, aMano: true } },
    ]);
    expect(chatDe(estado, 2, "juan")).toEqual([]);
    expect(chatDe(estado, 1, "juan")).toEqual([]);
    expect(estado.locales[2].contactos).toEqual(e.locales[2].contactos);
    expect(avisosAbiertos(estado, 2)).toEqual(avisosAbiertos(e, 2));
  });

  it("con un cliente nuevo lo crea con nombre, teléfono y patente normalizados", () => {
    const { estado } = reservar(base(), { cliente: pedro });
    const nuevo = estado.clientes.at(-1);
    expect(nuevo).toMatchObject({ nombre: "Pedro Nuevo", telefono: "3515559999", autos: ["AD456EF"] });
    expect(turnoDe(estado, 2, MANANA, 10).reservas[0].clienteId).toBe(nuevo?.id);
    expect(buscarEnElNegocio(estado, "pedro").map((c) => c.id)).toEqual([nuevo?.id]);
  });

  it("si el teléfono ya es de un cliente, usa ese y no crea otro", () => {
    const e = base();
    const { estado } = reservar(e, { cliente: { nombre: "", telefono: "0351 15 555 0001", patente: "AB123CD" } });
    expect(estado.clientes).toHaveLength(e.clientes.length);
    expect(turnoDe(estado, 2, MANANA, 10).reservas[0].clienteId).toBe("juan");
  });

  it("en el turno en curso todavía se puede reservar", () => {
    expect(reservar(base(), { dia: HOY, hora: 17 }).estado.locales[2].avisos).toHaveLength(1);
  });

  it.each([
    ["lleno", (e: Estado) => reservan(e, 2, 3, "mañana a las 10"), {}, { turno: "Ese turno ya está completo: elegí otra hora." }],
    ["día cerrado", (e: Estado) => e, { dia: DOMINGO }, { turno: "Ese día Local 2 no abre." }],
    ["antes de abrir", (e: Estado) => e, { hora: 8 }, { turno: "Fuera de horario: Local 2 atiende de 9 a 19." }],
    ["después de cerrar", (e: Estado) => e, { hora: 19 }, { turno: "Fuera de horario: Local 2 atiende de 9 a 19." }],
    ["ya pasó", (e: Estado) => e, { dia: HOY, hora: 16 }, { turno: "Ese turno ya pasó." }],
    ["cliente que no existe", (e: Estado) => e, { cliente: { id: "nadie" } }, { cliente: "Elegí un cliente de la lista, o cargalo como nuevo." }],
    [
      "cliente nuevo sin nombre, patente inválida y sin teléfono",
      (e: Estado) => e,
      { cliente: { nombre: " ", telefono: "12", patente: "Q 7" } },
      { nombre: "Poné el nombre del cliente.", patente: ERROR_PATENTE, telefono: "Poné el celular con característica, por ejemplo 351 555 1234." },
    ],
    ["patente vieja mal escrita", (e: Estado) => e, { cliente: { ...pedro, patente: "AB 1" } }, { patente: ERROR_PATENTE }],
  ] as const)("rechaza: %s, con el error y sin cambiar nada", (_, armar, datos, errores) => {
    const e = armar(base());
    const antes = structuredClone(e);
    expect(reservarAMano(e, { local: 2, dia: MANANA, hora: 10, cliente: juan, ...datos })).toEqual({ ok: false, errores });
    expect(e).toEqual(antes);
  });
});

describe("cancelar una reserva (S11)", () => {
  it("libera el lugar, no le escribe y al pasar el día no sale «No vino»", () => {
    const { estado, avisoId } = reservar(base());
    const r = cancelarReserva(estado, 2, avisoId);
    if (!r.ok) throw new Error(r.error);
    expect(turnoDe(r.estado, 2, MANANA, 10)).toMatchObject({ ocupados: 0, reservas: [] });
    expect(lugaresLibres(r.estado, 2, MANANA, 600)).toBe(3);
    expect(chatDe(r.estado, 2, "juan")).toEqual([]);
    expect(avisosAbiertos(r.estado, 2)).toEqual([]);
    const despues = adelantarDias(r.estado, 2);
    expect(despues.locales[2].avisos.filter((a) => a.tipo === "noVino")).toEqual([]);
    // Sin cancelar, sí: la prueba mira lo que tiene que mirar.
    expect(adelantarDias(estado, 2).locales[2].avisos.filter((a) => a.tipo === "noVino")).toHaveLength(1);
  });

  it("también cancela una del bot, y deshacer la vuelve a poner en su turno", () => {
    const e = juanEscribe(base(), "mañana a las 10");
    expect(ultimoDeJuan(e)).toContain("Te espero");
    const id = reservasDe(e, 2, "juan")[0].id;
    const r = cancelarReserva(e, 2, id);
    if (!r.ok) throw new Error(r.error);
    expect(turnoDe(r.estado, 2, MANANA, 10).ocupados).toBe(0);
    expect(chatDe(r.estado, 2, "juan")).toEqual(chatDe(e, 2, "juan"));
    const vuelta = deshacerCancelacion(r.estado, 2, id);
    expect(turnoDe(vuelta, 2, MANANA, 10)).toMatchObject({ ocupados: 1, reservas: [{ avisoId: id }] });
  });

  it.each([
    ["que no existe", (e: Estado) => ({ e, id: "a999" }), "Esa reserva ya no está."],
    ["ya cancelada", (e: Estado) => {
      const { estado, avisoId } = reservar(e);
      const r = cancelarReserva(estado, 2, avisoId);
      return { e: r.ok ? r.estado : estado, id: avisoId };
    }, "Esa reserva ya no está."],
    ["de un turno que pasó", (e: Estado) => {
      const { estado, avisoId } = reservar(e);
      return { e: { ...estado, ahora: MANANA + 11 * 3_600_000 }, id: avisoId };
    }, "Ese turno ya pasó: no se cancela."],
    ["de alguien que ya llegó", (e: Estado) => {
      const { estado, avisoId } = reservar(e, { dia: HOY, hora: 17 });
      const r = cargarAuto(estado, { patente: "AB123CD", telefono: "3515550001", servicio: "tradicional", local: 2 });
      return { e: r.ok ? r.estado : estado, id: avisoId };
    }, "Ya llegó: no se cancela."],
  ] as const)("no cancela una reserva %s", (_, armar, error) => {
    const { e, id } = armar(base());
    expect(cancelarReserva(e, 2, id)).toEqual({ ok: false, error });
  });
});
