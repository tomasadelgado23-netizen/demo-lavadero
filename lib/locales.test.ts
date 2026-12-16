import { describe, expect, it } from "vitest";
import { cargarAuto, editarServicio } from "./acciones";
import { recibirDeCliente } from "./bot";
import { avisosAbiertos, buscarClientes, chatDe, clientesDe, historial } from "./consultas";
import { TELEFONOS_LOCAL } from "./negocio";
import { nuevo, vacio, conCliente, cargarYTerminar } from "./pruebas/locales";

describe("cada local con su WhatsApp (S32)", () => {
  it("cada local tiene su número", () => {
    expect(TELEFONOS_LOCAL).toEqual({ 1: "351 555-0101", 2: "351 555-0202" });
  });

  it("un mensaje al número del Local 2 queda en el chat del Local 2, sin preguntar el local ni crear avisos (S14)", () => {
    const e = conCliente(vacio(), "juan", { 2: [10] });
    const r = recibirDeCliente(e, 2, "juan", "el sábado a la mañana");
    const chat = chatDe(r, 2, "juan");
    expect(chat).toHaveLength(1);
    expect(chat.at(-1)).toMatchObject({ de: "cliente", texto: "el sábado a la mañana" });
    expect(chat.map((m) => m.texto).join("\n")).not.toMatch(/qué local|Local 1 o/i);
    expect(avisosAbiertos(r, 2)).toEqual([]);
    expect(avisosAbiertos(r, 1)).toEqual([]);
  });

  it("el mensaje queda solo en el chat del local que lo recibió", () => {
    const e = conCliente(vacio(), "juan", { 1: [20], 2: [10] });
    const r = recibirDeCliente(e, 2, "juan", "gracias");
    expect(chatDe(r, 2, "juan").map((m) => m.texto)).toEqual(["gracias"]);
    expect(chatDe(r, 1, "juan")).toEqual([]);
  });
});

describe("clientes de cada local (S32)", () => {
  it("el que fue a los dos aparece en los dos, con el historial de cada uno", () => {
    const uno = cargarYTerminar(nuevo(), 1, { patente: "AB123CD", telefono: "3515551234" });
    const dos = cargarYTerminar(uno.e, 2, { patente: "AB123CD", telefono: "3515551234" });
    const id = uno.lavado.clienteId;
    expect(dos.lavado.clienteId).toBe(id);
    expect(clientesDe(dos.e, 1).map((c) => c.id)).toContain(id);
    expect(clientesDe(dos.e, 2).map((c) => c.id)).toContain(id);
    expect(historial(dos.e, 1, id).map((l) => l.id)).toEqual([uno.lavado.id]);
    expect(historial(dos.e, 2, id).map((l) => l.id)).toEqual([dos.lavado.id]);
    expect(buscarClientes(dos.e, 2, "AB123").map((c) => c.id)).toEqual([id]);
  });

  it("el que vino solo a un local no aparece en el otro", () => {
    const { e, lavado } = cargarYTerminar(nuevo(), 1, { patente: "AB123CD", telefono: "3515551234" });
    expect(clientesDe(e, 2).map((c) => c.id)).not.toContain(lavado.clienteId);
    expect(buscarClientes(e, 2, "AB123CD")).toEqual([]);
  });

  it("cada aviso de listo va al chat del local donde se lavó", () => {
    const { e, lavado } = cargarYTerminar(nuevo(), 2, { patente: "AB123CD", telefono: "3515551234" });
    expect(chatDe(e, 2, lavado.clienteId).at(-1)?.texto).toContain("Local 2");
    expect(chatDe(e, 1, lavado.clienteId)).toEqual([]);
  });
});

describe("precios de cada local (S32)", () => {
  it("cambiar un precio en el Local 2 no cambia lo que cobra el Local 1", () => {
    const r = editarServicio(nuevo(), 2, "tradicional", { nombre: "Tradicional", descripcion: "Carrocería e interior.", precio: "$ 41.000" });
    if (!r.ok) throw new Error("no guardó");
    const en1 = cargarAuto(r.estado, { patente: "AB123CD", telefono: "3515551234", servicio: "tradicional", local: 1, nombre: "Rita Benítez" });
    const en2 = cargarAuto(r.estado, { patente: "AC456EF", telefono: "3515552222", servicio: "tradicional", local: 2, nombre: "Rita Benítez" });
    if (!en1.ok || !en2.ok) throw new Error("no cargó");
    expect(en1.estado.lavados.at(-1)?.importe).toBe(30000);
    expect(en2.estado.lavados.at(-1)?.importe).toBe(41000);
  });
});
