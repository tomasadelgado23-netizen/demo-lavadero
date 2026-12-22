import { describe, expect, it, vi } from "vitest";

import { SIN_PERFIL, type Contexto } from "./acceso";
import { ETIQUETA, MAX_CUERPO, atenderErrorCliente } from "./errores";

/** `POST /api/errores` sin HTTP ni base: el contexto llega armado y el registro es un espía. */

const enc1 = { usuarioId: "usr_l1", rol: 1 } as Contexto;
const dueno = { usuarioId: "usr_dueno", rol: "dueno" } as Contexto;

const pedido = (cuerpo: string, headers: Record<string, string> = {}) =>
  new Request("https://lavadero.test/api/errores", { method: "POST", body: cuerpo, headers });

const valido = {
  message: "Cannot read properties of undefined (reading 'patente')",
  stack: "TypeError: Cannot read…\n    at Carril (app.js:1:2)",
  digest: "123456",
  url: "/",
  userAgent: "Mozilla/5.0 (iPad)",
  appVersion: "76ef9c7",
};

async function atender(ctx: Contexto | typeof SIN_PERFIL | null, cuerpo: string, headers?: Record<string, string>) {
  const registrar = vi.fn();
  const r = await atenderErrorCliente(ctx, pedido(cuerpo, headers), registrar);
  return { r, texto: await r.text(), registrar };
}

describe("POST /api/errores", () => {
  it("sin sesión: 401 y no registra nada", async () => {
    const { r, registrar } = await atender(null, JSON.stringify(valido));
    expect(r.status).toBe(401);
    expect(registrar).not.toHaveBeenCalled();
  });

  it("con sesión pero sin perfil: 403 y no registra nada", async () => {
    const { r, registrar } = await atender(SIN_PERFIL, JSON.stringify(valido));
    expect(r.status).toBe(403);
    expect(registrar).not.toHaveBeenCalled();
  });

  it("registra una sola línea con el usuario, el rol y el error; contesta 204 sin cuerpo", async () => {
    const { r, texto, registrar } = await atender(enc1, JSON.stringify(valido));
    expect(r.status).toBe(204);
    expect(texto).toBe("");
    expect(registrar).toHaveBeenCalledTimes(1);
    const [etiqueta, linea] = registrar.mock.calls[0];
    expect(etiqueta).toBe(ETIQUETA);
    expect(ETIQUETA).toBe("[error-cliente]");
    expect(linea).not.toContain("\n");
    expect(JSON.parse(linea)).toEqual({ usuario: "usr_l1", rol: 1, ...valido });
  });

  it("el dueño también reporta; los campos opcionales que faltan no aparecen", async () => {
    const { r, registrar } = await atender(dueno, JSON.stringify({ message: "x", url: "/", userAgent: "ua" }));
    expect(r.status).toBe(204);
    expect(JSON.parse(registrar.mock.calls[0][1])).toEqual({ usuario: "usr_dueno", rol: "dueno", message: "x", url: "/", userAgent: "ua" });
  });

  it("la url queda sin consulta ni ancla", async () => {
    const { registrar } = await atender(enc1, JSON.stringify({ ...valido, url: "/clientes?telefono=351555&x=1#arriba" }));
    expect(JSON.parse(registrar.mock.calls[0][1]).url).toBe("/clientes");
  });

  it("recorta el stack a 2000 caracteres y el mensaje a 500", async () => {
    const { r, registrar } = await atender(enc1, JSON.stringify({ ...valido, message: "m".repeat(900), stack: "s".repeat(3000) }));
    expect(r.status).toBe(204);
    const linea = JSON.parse(registrar.mock.calls[0][1]);
    expect(linea.stack).toHaveLength(2000);
    expect(linea.message).toHaveLength(500);
  });

  it("ignora campos de más: no se registran", async () => {
    const { registrar } = await atender(enc1, JSON.stringify({ ...valido, email: "carla@lavadero.test", estado: { autos: [1] } }));
    const linea = JSON.parse(registrar.mock.calls[0][1]);
    expect(linea).not.toHaveProperty("email");
    expect(linea).not.toHaveProperty("estado");
  });

  it.each([
    ["no es JSON", "no-json"],
    ["no es un objeto", JSON.stringify(["x"])],
    ["sin mensaje", JSON.stringify({ ...valido, message: undefined })],
    ["mensaje vacío", JSON.stringify({ ...valido, message: "" })],
    ["url que no es una ruta", JSON.stringify({ ...valido, url: "https://otro.test/" })],
    ["stack que no es texto", JSON.stringify({ ...valido, stack: 3 })],
  ])("400 si %s, sin repetir lo que llegó ni registrar", async (_caso, cuerpo) => {
    const { r, texto, registrar } = await atender(enc1, cuerpo);
    expect(r.status).toBe(400);
    expect(texto).not.toContain("otro.test");
    expect(texto).not.toContain("no-json");
    expect(registrar).not.toHaveBeenCalled();
  });

  it("413 si el cuerpo pasa el tope, aunque no declare el largo", async () => {
    const grande = JSON.stringify({ ...valido, stack: "s".repeat(MAX_CUERPO) });
    const { r, texto, registrar } = await atender(enc1, grande);
    expect(r.status).toBe(413);
    expect(texto).not.toContain("sss");
    expect(registrar).not.toHaveBeenCalled();
  });

  it("413 por el largo declarado, sin leer el cuerpo", async () => {
    const { r, registrar } = await atender(enc1, JSON.stringify(valido), { "content-length": String(MAX_CUERPO + 1) });
    expect(r.status).toBe(413);
    expect(registrar).not.toHaveBeenCalled();
  });

  it("un cuerpo justo en el tope pasa", async () => {
    const base = JSON.stringify({ ...valido, stack: "" });
    const cuerpo = JSON.stringify({ ...valido, stack: "s".repeat(MAX_CUERPO - base.length) });
    expect(new TextEncoder().encode(cuerpo).length).toBe(MAX_CUERPO);
    const { r } = await atender(enc1, cuerpo);
    expect(r.status).toBe(204);
  });
});
