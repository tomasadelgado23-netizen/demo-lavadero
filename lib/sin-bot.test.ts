import { describe, expect, it } from "vitest";
import { avisarPromo, destinatariosDelLocal, recibirPromos } from "./acciones";
import { darDeBaja, recibirDeCliente, resolverAviso } from "./bot";
import { avisosAbiertos, chatDe } from "./consultas";
import type { Estado, LocalId } from "./tipos";
import { conCliente, vacio } from "./pruebas/locales";

/** WhatsApp solo para promos y avisos (S14): nadie le contesta solo al cliente. */
const base = () => conCliente(vacio(), "juan", { 1: [5], 2: [9] });
const chat = (e: Estado, local: LocalId = 1) => chatDe(e, local, "juan");
const bajas = (e: Estado, local: LocalId = 1) => avisosAbiertos(e, local).filter((a) => a.tipo === "baja");

describe("el mensaje del cliente queda en el chat y nadie le contesta solo (S14)", () => {
  it.each([
    "¿Cuánto sale el premium?",
    "¿Hacen limpieza de tapizado?",
    "¿A qué hora abren?",
    "¿Dónde quedan?",
    "¿Aceptan tarjeta?",
    "¿Cuánto tarda el premium?",
    "Hola",
    "Gracias",
    "No",
    "Dale",
    "¿Puedo ir el sábado a la mañana?",
    "¿Arreglan rayones?",
  ])("«%s»: solo su mensaje, a su hora; nadie contesta ni se crea un aviso", (texto) => {
    const e = base();
    const r = recibirDeCliente(e, 1, "juan", texto);
    expect(chat(r)).toEqual([{ id: expect.any(String), de: "cliente", texto, hora: r.ahora }]);
    expect(r.locales[1].avisos).toEqual(e.locales[1].avisos);
    expect(r.locales[2]).toEqual(e.locales[2]);
    expect(r.clientes).toEqual(e.clientes);
  });

  it("un mensaje vacío no hace nada", () => {
    const e = base();
    expect(recibirDeCliente(e, 1, "juan", "   ")).toBe(e);
  });
});

describe("BAJA: la da de baja el encargado (S14)", () => {
  it.each(["BAJA", "baja por favor", "No me manden más"])("«%s» crea el aviso «baja» y no cambia nada más", (texto) => {
    const e = base();
    const r = recibirDeCliente(e, 1, "juan", texto);
    expect(chat(r).map((m) => m.de)).toEqual(["cliente"]);
    expect(bajas(r)).toEqual([{ id: expect.any(String), clienteId: "juan", tipo: "baja", texto, hora: r.ahora, resuelto: false }]);
    expect(r.clientes).toEqual(e.clientes);
    expect(destinatariosDelLocal(r, 1).map((c) => c.id)).toEqual(["juan"]);
    expect(bajas(r, 2)).toEqual([]);
  });

  it("si insiste con el aviso abierto, no se repite", () => {
    const r = recibirDeCliente(recibirDeCliente(base(), 1, "juan", "BAJA"), 1, "juan", "BAJA!!");
    expect(bajas(r)).toHaveLength(1);
    expect(chat(r)).toHaveLength(2);
  });

  it("«Dar de baja» lo saca de las promos de los dos locales, sin escribirle", () => {
    const pidio = recibirDeCliente(base(), 1, "juan", "BAJA");
    const r = darDeBaja(pidio, 1, bajas(pidio)[0].id);
    expect(r.clientes[0].sinPromos).toBe(true);
    expect(bajas(r)).toEqual([]);
    expect(chat(r)).toEqual(chat(pidio));
    for (const local of [1, 2] as const) {
      const antes = chat(r, local).length;
      expect(chat(avisarPromo(r, local, "traeTuAuto"), local)).toHaveLength(antes);
      expect(destinatariosDelLocal(r, local)).toEqual([]);
    }
  });

  it("«Descartar» cierra el aviso y la promo le sigue llegando", () => {
    const pidio = recibirDeCliente(base(), 1, "juan", "BAJA");
    const r = resolverAviso(pidio, 1, bajas(pidio)[0].id);
    expect(r.clientes[0].sinPromos).toBe(false);
    expect(bajas(r)).toEqual([]);
    expect(chat(avisarPromo(r, 1, "traeTuAuto")).at(-1)?.texto).toMatch(/respondé BAJA\.$/);
  });

  it("al que ya no recibe promos no se le abre otro aviso", () => {
    const e = conCliente(vacio(), "juan", { 1: [5] }, { sinPromos: true });
    expect(bajas(recibirDeCliente(e, 1, "juan", "BAJA"))).toEqual([]);
  });
});

describe("«Recibe promos» en la ficha (S14)", () => {
  it("apagarlo lo da de baja en los dos locales y cierra los avisos de baja abiertos", () => {
    let e = recibirDeCliente(base(), 1, "juan", "BAJA");
    e = recibirDeCliente(e, 2, "juan", "BAJA");
    const r = recibirPromos(e, "juan", false);
    expect(r.clientes[0].sinPromos).toBe(true);
    expect([bajas(r, 1), bajas(r, 2)]).toEqual([[], []]);
    expect(chat(r)).toEqual(chat(e));
  });

  it("prenderlo lo vuelve a sumar a las promos", () => {
    const e = conCliente(vacio(), "juan", { 1: [5] }, { sinPromos: true });
    const r = recibirPromos(e, "juan", true);
    expect(r.clientes[0].sinPromos).toBe(false);
    expect(destinatariosDelLocal(r, 1).map((c) => c.id)).toEqual(["juan"]);
  });
});
