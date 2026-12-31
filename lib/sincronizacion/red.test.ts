import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Cola } from "./cola";
import { DemasiadosIntentos, FallaDelServidor, LoteRechazado, SinPerfil, SinSesion, TiempoAgotado, crearSincronizador } from "./sincronizador";

/**
 * Cómo lee el equipo las respuestas HTTP (revisión T3): 204 es «nada nuevo»,
 * 401 es «Entrar», 400/403 sacan el lote y lo demás se reintenta.
 */

const getSession = vi.fn();
const signInEmail = vi.fn();
const signOut = vi.fn();
vi.mock("@/lib/auth-cliente", () => ({
  authCliente: {
    getSession: (...a: unknown[]) => getSession(...a),
    signIn: { email: (...a: unknown[]) => signInEmail(...a) },
    signOut: (...a: unknown[]) => signOut(...a),
  },
}));
const { redHttp, relojDelEquipo, versionDelServidor } = await import("./red");

const fetchFalso = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
beforeEach(() => {
  vi.stubGlobal("fetch", fetchFalso);
});
// Cada test deja los dobles como estaban: un `mockImplementation` que nunca contesta (los del plazo) no sigue en el próximo.
afterEach(() => {
  for (const doble of [fetchFalso, getSession, signInEmail, signOut]) doble.mockReset();
  vi.unstubAllGlobals();
});

const responder = (status: number, cuerpo?: unknown) => fetchFalso.mockResolvedValueOnce(new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), { status }));
const comando = { id: "00000000-0000-4000-8000-000000000001", tipo: "agregarCuenta", datos: { nombre: "Galicia" }, hora: 0, local: null } as never;

describe("el reloj del equipo contra el del servidor (prueba profunda, D1)", () => {
  const conFecha = (status: number, desfase: number, cuerpo?: unknown) =>
    fetchFalso.mockResolvedValueOnce(new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), { status, headers: { date: new Date(Date.now() - desfase).toUTCString() } }));

  it("cada respuesta de /api/estado o /api/comandos anota si el reloj del equipo está corrido más de 10 min", async () => {
    conFecha(204, 20 * 60_000);
    await redHttp.traer(null);
    expect(relojDelEquipo()).toBe("adelantado");
    conFecha(200, -20 * 60_000, { resultados: [] });
    await redHttp.enviar([comando]);
    expect(relojDelEquipo()).toBe("atrasado");
    conFecha(204, 60_000);
    await redHttp.traer(null);
    expect(relojDelEquipo()).toBeNull();
  });
});

describe("la versión del servidor (actualizar sola, S1 y S2)", () => {
  const conVersion = (status: number, version: string | null, cuerpo?: unknown) =>
    fetchFalso.mockResolvedValueOnce(new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), { status, headers: version === null ? {} : { "x-version-app": version } }));

  it("la anota de cada respuesta buena, también de un 204 y de /api/comandos", async () => {
    conVersion(204, "v1");
    await redHttp.traer(null);
    expect(versionDelServidor()).toBe("v1");
    conVersion(200, "v2", { resultados: [] });
    await redHttp.enviar([comando]);
    expect(versionDelServidor()).toBe("v2");
  });

  it("un 401 o un 500 no la cambian; una buena que no la dice, la borra", async () => {
    conVersion(204, "v2");
    await redHttp.traer(null);
    for (const status of [401, 500]) {
      conVersion(status, "v3");
      await expect(redHttp.traer(null)).rejects.toThrow();
      expect(versionDelServidor()).toBe("v2");
    }
    conVersion(204, null);
    await redHttp.traer(null);
    expect(versionDelServidor()).toBeNull();
  });
});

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
    // Contestó con un error (no es la conexión): el lote se reenvía entero, esperando cada vez más.
    responder(500);
    await expect(redHttp.enviar([comando])).rejects.toBeInstanceOf(FallaDelServidor);
    fetchFalso.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(redHttp.enviar([comando])).rejects.toBeInstanceOf(TypeError);
  });
});

describe("403 sin perfil (revisión T4)", () => {
  it("traer y enviar: 403 con `codigo: sin_perfil` es SinPerfil; otro 403 sigue siendo LoteRechazado", async () => {
    const sinPerfil = { error: "Tu usuario no tiene un local asignado. Pedile al dueño que te lo asigne.", codigo: "sin_perfil" };
    responder(403, sinPerfil);
    await expect(redHttp.traer(null)).rejects.toBeInstanceOf(SinPerfil);
    responder(403, sinPerfil);
    await expect(redHttp.enviar([comando])).rejects.toBeInstanceOf(SinPerfil);
    responder(403, { error: "No puede escribir acciones del local 2." });
    await expect(redHttp.enviar([comando])).rejects.toBeInstanceOf(LoteRechazado);
  });
});

describe("entrar (Better Auth)", () => {
  it("200 es el id; 400 y 401, mail o clave mal (null); 429, DemasiadosIntentos; otro error o sin red, uno que se reintenta", async () => {
    signInEmail.mockResolvedValueOnce({ data: { user: { id: "usr-1" } }, error: null });
    expect(await redHttp.entrar("uno@lavadero.test", "clave")).toBe("usr-1");
    expect(signInEmail).toHaveBeenCalledWith(expect.objectContaining({ email: "uno@lavadero.test", password: "clave" }));
    for (const status of [400, 401]) {
      signInEmail.mockResolvedValueOnce({ data: null, error: { status } });
      expect(await redHttp.entrar("uno@lavadero.test", "mal")).toBeNull();
    }
    signInEmail.mockResolvedValueOnce({ data: null, error: { status: 429 } });
    await expect(redHttp.entrar("uno@lavadero.test", "clave")).rejects.toBeInstanceOf(DemasiadosIntentos);
    signInEmail.mockResolvedValueOnce({ data: null, error: { status: 500 } });
    const e = await redHttp.entrar("uno@lavadero.test", "clave").catch((x: unknown) => x);
    expect(e).toBeInstanceOf(Error);
    expect(e).not.toBeInstanceOf(DemasiadosIntentos);
    signInEmail.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(redHttp.entrar("uno@lavadero.test", "clave")).rejects.toBeInstanceOf(TypeError);
  });
});

describe("salir (Better Auth)", () => {
  it("sin error resuelve; con cualquier error (también 429) tira y la pantalla dice que no se pudo", async () => {
    signOut.mockResolvedValueOnce({ data: { success: true }, error: null });
    await expect(redHttp.salir()).resolves.toBeUndefined();
    for (const status of [429, 500]) {
      signOut.mockResolvedValueOnce({ data: null, error: { status } });
      await expect(redHttp.salir()).rejects.toThrow(`Better Auth contestó ${status}.`);
    }
  });
});

describe("plazo de cada pedido (revisión R3-005)", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  /** Un pedido que nunca contesta; anota si lo abortaron. */
  const colgado = (signal: AbortSignal | null | undefined, abortados: boolean[]) =>
    new Promise<never>(() => signal?.addEventListener("abort", () => abortados.push(true)));

  /** Espera `ms` (con el reloj falso) y dice si `p` ya falló y con qué. */
  async function aLos(p: Promise<unknown>, ms: number) {
    let error: unknown = null;
    p.catch((e: unknown) => (error = e));
    await vi.advanceTimersByTimeAsync(ms);
    return error;
  }

  it("enviar y traer colgados: a los 15 s se abortan y tiran TiempoAgotado (se reintenta, como sin red)", async () => {
    const abortados: boolean[] = [];
    fetchFalso.mockImplementation((_, init) => colgado(init?.signal, abortados));
    for (const pedir of [() => redHttp.enviar([comando]), () => redHttp.traer(null)]) {
      const p = pedir();
      expect(await aLos(p, 14_999)).toBeNull();
      expect(await aLos(p, 1)).toBeInstanceOf(TiempoAgotado);
    }
    expect(abortados).toEqual([true, true]);
  });

  it("entrar, salir y quien colgados: a los 10 s tiran TiempoAgotado", async () => {
    const abortados: boolean[] = [];
    const auth = (o?: { fetchOptions?: { signal?: AbortSignal } }) => colgado(o?.fetchOptions?.signal, abortados);
    getSession.mockImplementation(auth);
    signInEmail.mockImplementation(auth);
    signOut.mockImplementation(auth);
    for (const pedir of [() => redHttp.quien(), () => redHttp.entrar("uno@lavadero.test", "clave"), () => redHttp.salir()]) {
      const p = pedir();
      expect(await aLos(p, 9_999)).toBeNull();
      expect(await aLos(p, 1)).toBeInstanceOf(TiempoAgotado);
    }
    expect(abortados).toEqual([true, true, true]);
  });

  it("con el motor: un `GET /api/estado` colgado vence y la vuelta siguiente trae el estado", async () => {
    let guardada: Cola | null = null;
    const guardado = { leer: async () => guardada, guardar: async (c: Cola) => void (guardada = c), borrar: async () => void (guardada = null) };
    getSession.mockResolvedValue({ data: { user: { id: "usr-1" } }, error: null });
    fetchFalso.mockImplementationOnce(() => new Promise(() => {}));
    const sync = crearSincronizador({ red: redHttp, guardado, alRechazar: () => {}, programar: () => {} });
    const inicio = sync.iniciar();
    await vi.advanceTimersByTimeAsync(15_000);
    await inicio;
    expect(sync.foto()).toMatchObject({ modo: "servidor", conectado: false, estado: null });

    responder(200, { seq: 1, rol: "dueno", estado: { lavados: [] } });
    await sync.sincronizar();
    expect(sync.foto()).toMatchObject({ modo: "servidor", conectado: true, estado: { lavados: [] } });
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
    for (const status of [429, 502]) {
      getSession.mockResolvedValueOnce({ data: null, error: { status } });
      const e = await redHttp.quien().catch((x: unknown) => x);
      expect(e).toBeInstanceOf(Error);
      expect(e).not.toBeInstanceOf(SinSesion);
    }
  });
});
