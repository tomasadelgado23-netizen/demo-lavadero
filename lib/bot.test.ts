import { beforeEach, describe, expect, it } from "vitest";
import { adelantarDias, cargarAuto, cerrarDia, marcarListo } from "./acciones";
import { recibirDeCliente, recibirDeDueno, responderAviso } from "./bot";
import { clientesDormidos, resumenDelDia } from "./consultas";
import { pesos } from "./formato";
import { crearSemilla } from "./semilla";
import type { Estado } from "./tipos";

const HOY = Date.UTC(2026, 11, 8);
let e: Estado;
let id: string;

/** Cliente que lavó, pasaron 15 días y recibió el recordatorio. Miércoles 23/12. */
beforeEach(() => {
  const r = cargarAuto(crearSemilla(HOY), {
    patente: "AB123CD", telefono: "3515551234", servicio: "tradicional", local: 2,
  });
  if (!r.ok) throw new Error("no cargó");
  id = r.estado.clienteActivo ?? "";
  const lavado = r.estado.lavados.at(-1);
  e = adelantarDias(marcarListo(r.estado, lavado?.id ?? ""), 15);
});

const ultimo = (x: Estado) => x.chats[id].at(-1);
/** Los avisos de este cliente: la semilla trae otros (cera vencida). */
const deEl = (x: Estado) => x.avisos.filter((a) => a.clienteId === id);

describe("el cliente contesta", () => {
  it("con día y local confirma la reserva y le avisa al encargado", () => {
    const r = recibirDeCliente(e, id, "Sábado a la mañana en el local 2");
    expect(ultimo(r)?.texto).toMatch(/sábado 26\/12 a las 10:00 en Local 2/);
    // El recordatorio no promete descuento: la reserva tampoco lo nombra.
    expect(ultimo(r)?.texto).not.toContain("%");
    expect(deEl(r)).toHaveLength(1);
    expect(deEl(r)[0]).toMatchObject({ tipo: "reserva", clienteId: id, resuelto: false });
  });

  it("junta los datos de a uno, sin volver a pedir lo que ya dijo", () => {
    let r = recibirDeCliente(e, id, "dale");
    expect(ultimo(r)?.texto).toContain("día");
    r = recibirDeCliente(r, id, "el sábado a la tarde");
    expect(ultimo(r)?.texto).toMatch(/Local 1 o.*Local 2/);
    expect(deEl(r)).toHaveLength(0);
    r = recibirDeCliente(r, id, "2");
    expect(ultimo(r)?.texto).toMatch(/sábado 26\/12 a las 16:00 en Local 2/);
  });

  it("no reserva en un horario que ya pasó ni con el local cerrado", () => {
    expect(deEl(recibirDeCliente(e, id, "hoy a la mañana local 1"))).toHaveLength(0);
    const cerrado = recibirDeCliente(e, id, "sábado a las 22 local 1");
    expect(deEl(cerrado)).toHaveLength(0);
    expect(ultimo(cerrado)?.texto).toContain("9 a 19");
  });

  it("si no entiende, avisa al encargado en vez de inventar (criterio 8)", () => {
    const r = recibirDeCliente(e, id, "¿Hacen limpieza de tapizado?");
    expect(deEl(r)[0]).toMatchObject({ tipo: "persona", texto: "¿Hacen limpieza de tapizado?" });
    const largo = r.chats[id].length;
    const insiste = recibirDeCliente(r, id, "es un sillón de auto viejo");
    // Lista de Ezequiel: «After handing off to a person, a client who keeps writing gets nothing.»
    expect(insiste.chats[id]).toHaveLength(largo + 2);
    expect(ultimo(insiste)).toMatchObject({ de: "bot", texto: "Se lo sumé al encargado. Te escribe por acá." });
    expect(deEl(insiste)).toHaveLength(1);
    expect(deEl(insiste)[0].texto).toContain("sillón");
  });

  it("el encargado contesta y el aviso queda resuelto", () => {
    const r = recibirDeCliente(e, id, "¿Hacen limpieza de tapizado?");
    const contestado = responderAviso(r, deEl(r)[0].id, "Sí, pasá y lo vemos");
    expect(ultimo(contestado)).toMatchObject({ de: "encargado", texto: "Sí, pasá y lo vemos" });
    expect(deEl(contestado)[0].resuelto).toBe(true);
  });

  it("la baja saca las promos", () => {
    const r = recibirDeCliente(e, id, "BAJA");
    expect(r.clientes.find((c) => c.id === id)?.sinPromos).toBe(true);
  });

  it("un mensaje vacío no hace nada", () => {
    expect(recibirDeCliente(e, id, "   ")).toBe(e);
  });
});

describe("el dueño pregunta (criterio 7)", () => {
  const respuesta = (x: Estado, t: string) => recibirDeDueno(x, t).chatDueno.at(-1)?.texto ?? "";

  it("cuánto facturó hoy cada local", () => {
    const { locales } = resumenDelDia(e);
    const texto = respuesta(e, "¿Cuánto facturé hoy en cada local?");
    expect(texto).toContain(pesos(locales[0].total));
    expect(texto).toContain(pesos(locales[1].total));
  });

  it("quién no vuelve hace un mes", () => {
    const x = cerrarDia(crearSemilla(HOY));
    const texto = respuesta(x, "¿Quién no vuelve hace un mes?");
    expect(texto).toContain("12");
    expect(texto).toContain(clientesDormidos(x)[0].cliente.autos[0]);
  });

  it("a otra cosa dice que no sabe y no tira ningún número", () => {
    const texto = respuesta(e, "¿Cuánto facturé ayer?");
    expect(texto).not.toMatch(/\$/);
  });
});
