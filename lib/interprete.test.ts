import { describe, expect, it } from "vitest";
import { interpretarCliente, interpretarDueno } from "./interprete";

// Martes 8/12/2026, 17:30.
const AHORA = Date.UTC(2026, 11, 8, 17, 30);
const dia = (d: number) => Date.UTC(2026, 11, d);
const leer = (t: string) => interpretarCliente(t, AHORA);

describe("interpretarCliente: querer venir, con día y hora si los dice (S13)", () => {
  it.each([
    ["Sábado a la mañana", dia(12), 600],
    ["el sabado a las 11", dia(12), 660],
    ["mañana a la tarde", dia(9), 960],
    ["pasado mañana 10:30 hs", dia(10), 630],
    ["viernes a las 4", dia(11), 960],
    ["el martes", dia(15), null],
  ])("%s", (texto, d, minutos) => {
    expect(leer(texto)).toEqual({ tipo: "venir", dia: d, minutos });
  });

  it("acepta datos sueltos", () => {
    expect(leer("el jueves")).toEqual({ tipo: "venir", dia: dia(10), minutos: null });
    expect(leer("a la mañana")).toEqual({ tipo: "venir", dia: null, minutos: 600 });
  });

  // Cada local tiene su WhatsApp (S32): el local es el del número, y nombrarlo no es una duda.
  it.each([
    ["Sábado a la mañana en el local 2", dia(12), 600],
    ["el sabado a las 11 en el 1", dia(12), 660],
    ["mañana a la tarde, local 1", dia(9), 960],
    ["mañana a la mañana local 2", dia(9), 600],
    ["pasado mañana 10:30 hs local dos", dia(10), 630],
    ["viernes a las 4 local 1", dia(11), 960],
    ["el martes en el local 1", dia(15), null],
    ["en el local 2", null, null],
  ])("nombrar el local no es una duda: %s", (texto, d, minutos) => {
    expect(leer(texto)).toEqual({ tipo: "venir", dia: d, minutos });
  });

  it("un «2» pelado no es nada: el bot ya no pregunta el local", () => {
    expect(leer("2")).toEqual({ tipo: "duda" });
  });
});

describe("interpretarCliente: lo demás", () => {
  it.each([
    ["dale!", "si"],
    ["Sí, quiero", "si"],
    ["no, gracias", "no"],
    ["Muchas gracias", "gracias"],
    ["BAJA", "baja"],
    ["no me manden más mensajes", "baja"],
  ])("%s → %s", (texto, tipo) => {
    expect(leer(texto)).toEqual({ tipo });
  });

  it.each([
    ["Hola", { tipo: "saludo" }],
    ["¿Hacen limpieza de tapizado?", { tipo: "consulta", temas: ["hacen"], texto: "hacen limpieza de tapizado", objeto: "limpieza de tapizado" }],
    ["cuánto sale el sábado en el local 2", { tipo: "consulta", temas: ["precios"], texto: "cuanto sale el sabado en el local 2", objeto: "" }],
    ["¿Dónde quedan y a qué hora abren?", { tipo: "consulta", temas: ["horario", "donde"], texto: "donde quedan y a que hora abren", objeto: "" }],
    ["¿Aceptan transferencia?", { tipo: "consulta", temas: ["pago"], texto: "aceptan transferencia", objeto: "" }],
    ["¿Cuánto tarda el lavado?", { tipo: "consulta", temas: ["demora"], texto: "cuanto tarda el lavado", objeto: "" }],
  ])("consulta (T9): %s", (texto, esperado) => {
    expect(leer(texto)).toEqual(esperado);
  });

  it.each([
    "El sábado no puedo",
    "me cobraron mal el precio",
    "me quedó una raya en la puerta",
    "quiero cancelar lo del sábado",
    "sábado o domingo, local 1",
    "el sábado 26 local 2",
    "local 1 o local 2",
    "local 3 el sábado",
    "asdfgh",
    "",
  ])("ante la duda no inventa: %s", (texto) => {
    expect(leer(texto)).toEqual({ tipo: "duda" });
  });
});

describe("interpretarDueno", () => {
  it.each([
    ["¿Cuánto facturé hoy en cada local?", "facturacion"],
    ["cuanto hicimos hoy", "facturacion"],
    ["¿Quién no vuelve hace un mes?", "dormidos"],
    ["que clientes no vienen hace mas de 30 dias", "dormidos"],
    ["¿Cuánto facturé ayer?", "duda"],
    ["cuánto facturé en el mes", "duda"],
    ["¿Quién no vuelve hace una semana?", "duda"],
    ["¿cuánto gasté en shampoo hoy?", "duda"],
  ])("%s → %s", (texto, esperado) => {
    expect(interpretarDueno(texto)).toBe(esperado);
  });
});
