import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LoteRechazado, SinSesion } from "./sincronizador";

/**
 * Cómo lee el equipo las respuestas HTTP (revisión T3): 204 es «nada nuevo»,
 * 401 es «Entrar», 400/403 sacan el lote y lo demás se reintenta.
 */

const getSession = vi.fn();
vi.mock("@/lib/auth-cliente", () => ({ authCliente: { getSession: (...a: unknown[]) => getSession(...a) } }));
const { redHttp } = await import("./red");

const fetchFalso = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
beforeEach(() => {
  fetchFalso.mockReset();
  getSession.mockReset();
  vi.stubGlobal("fetch", fetchFalso);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const responder = (status: number, cuerpo?: unknown) => fetchFalso.mockResolvedValueOnce(new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), { status }));
const comando = { id: "00000000-0000-4000-8000-000000000001", tipo: "agregarCuenta", datos: { nombre: "Galicia" }, hora: 0, local: null } as never;

describe("traer (GET /api/estado)", () => {
  it("manda de quién es la base (seq, rol y usuario); 204 es `null` y 200 es la base", async () => {
    responder(204);
    expect(await redHttp.traer({ seq: 7, rol: "dueno", usuario: "usr 1" })).toBeNull();
    expect(fetchFalso.mock.calls[0][0]).toBe("/api/estado?desde=7&rol=dueno&usuario=usr+1");

    const base = { seq: 8, rol: 1, estado: { lavados: [] } };
    responder(200, base);
    expect(await redHttp.traer(null)).toEqual(base);
    expect(fetchFalso.mock.calls[1][0]).toBe("/api/estado");
  });

  it("401 es SinSesion; 400 y 403, LoteRechazado; 500, un error que se reintenta", async () => {
    responder(401);
    await expect(redHttp.traer(null)).rejects.toBeInstanceOf(SinSesion);
    for (const status of [400, 403]) {
      responder(status);
      await expect(redHttp.traer(null)).rejects.toBeInstanceOf(LoteRechazado);
    }
    responder(500);
    const e = await redHttp.traer(null).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(Error);
    expect(e).not.toBeInstanceOf(SinSesion);
    expect(e).not.toBeInstanceOf(LoteRechazado);
  });
});

describe("enviar (POST /api/comandos)", () => {
  it("200 son los resultados; 401 SinSesion; 400/403 LoteRechazado con el motivo; 500 y sin red se reintentan", async () => {
    const resultados = [{ id: "00000000-0000-4000-8000-000000000001", aceptada: true, motivo: null, seq: 1 }];
    responder(200, { resultados });
    expect(await redHttp.enviar([comando])).toEqual(resultados);
    expect(JSON.parse(fetchFalso.mock.calls[0][1]!.body as string)).toEqual({ comandos: [comando] });

    responder(401);
    await expect(redHttp.enviar([comando])).rejects.toBeInstanceOf(SinSesion);
    for (const status of [400, 403]) {
      responder(status);
      await expect(redHttp.enviar([comando])).rejects.toThrow(new LoteRechazado("El servidor no aceptó estos cambios."));
    }
    responder(503);
    await expect(redHttp.enviar([comando])).rejects.toThrow("El servidor contestó 503.");
    fetchFalso.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(redHttp.enviar([comando])).rejects.toBeInstanceOf(TypeError);
  });
});

describe("quien (la sesión)", () => {
  it("con sesión, su id; sin sesión, null; 401, SinSesion; otro error, uno que se reintenta", async () => {
    getSession.mockResolvedValueOnce({ data: { user: { id: "usr-1" } }, error: null });
    expect(await redHttp.quien()).toBe("usr-1");
    getSession.mockResolvedValueOnce({ data: null, error: null });
    expect(await redHttp.quien()).toBeNull();
    getSession.mockResolvedValueOnce({ data: null, error: { status: 401 } });
    await expect(redHttp.quien()).rejects.toBeInstanceOf(SinSesion);
    getSession.mockResolvedValueOnce({ data: null, error: { status: 502 } });
    const e = await redHttp.quien().catch((x: unknown) => x);
    expect(e).toBeInstanceOf(Error);
    expect(e).not.toBeInstanceOf(SinSesion);
  });
});
