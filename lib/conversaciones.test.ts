import { describe, expect, it } from "vitest";
import { cargarAuto, marcarListo } from "./acciones";
import { recibirDeCliente } from "./bot";
import { chatDe, conversaciones } from "./consultas";
import { crearSemilla } from "./semilla";
import { enlaceParaElegir } from "./telefono";
import type { Estado, Lavado } from "./tipos";

const nuevo = () => crearSemilla(Date.UTC(2026, 11, 8));
function listo(e: Estado, patente: string, telefono: string) {
  const r = cargarAuto(e, { patente, telefono, servicio: "tradicional", local: 1, nombre: "Rita Benítez" });
  if (!r.ok) throw new Error("no cargó");
  const lavado = r.estado.lavados.at(-1) as Lavado;
  return { e: marcarListo(r.estado, lavado.id), id: lavado.clienteId };
}

describe("conversaciones (S28)", () => {
  it("una por cliente con mensajes, la última arriba, con su último mensaje", () => {
    const uno = listo(nuevo(), "AB123CD", "3515551111");
    const dos = listo(uno.e, "AC456EF", "3515552222");
    const contesta = recibirDeCliente(dos.e, 1, uno.id, "gracias");
    const lista = conversaciones(contesta, 1);
    expect(lista.map((c) => c.cliente.id).slice(0, 2)).toEqual([uno.id, dos.id]);
    expect(lista[0].ultimo.texto).toBe(chatDe(contesta, 1, uno.id).at(-1)?.texto);
    expect(lista.every((c) => chatDe(contesta, 1, c.cliente.id).length > 0)).toBe(true);
  });

  it("sin mensajes, no hay conversación", () => {
    const e = nuevo();
    expect(conversaciones({ ...e, locales: { ...e.locales, 1: { ...e.locales[1], chats: {} } } }, 1)).toEqual([]);
  });
});

describe("enlace para elegir a quién (S28)", () => {
  it("abre WhatsApp con el texto y sin número", () => {
    expect(enlaceParaElegir("Caja: $1.000 & listo")).toBe("https://api.whatsapp.com/send?text=Caja%3A%20%241.000%20%26%20listo");
  });
});
