import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SIN_PERFIL } from "@/lib/servidor/acceso";
import { CABECERA_VERSION } from "./version";

// S1: las rutas de verdad, con la sesión y la base de mentira.
const sesion = vi.hoisted(() => ({ ctx: null as unknown }));
vi.mock("@/lib/servidor/sesion", () => ({ contextoDelPedido: async () => sesion.ctx }));
vi.mock("@/lib/servidor/db", () => ({ getDb: () => ({}) }));
vi.mock("@/lib/servidor/comandos", async (original) => {
  const real = await original<typeof import("@/lib/servidor/comandos")>();
  return {
    ...real,
    atenderEstado: (...a: Parameters<typeof real.atenderEstado>) => (sesion.ctx === "sinNovedad" ? new Response(null, { status: 204 }) : real.atenderEstado(...a)),
    atenderComandos: (...a: Parameters<typeof real.atenderComandos>) => (sesion.ctx === "conResultados" ? Response.json({ resultados: [] }) : real.atenderComandos(...a)),
  };
});
const { GET } = await import("@/app/api/estado/route");
const { POST } = await import("@/app/api/comandos/route");

const pedirEstado = (consulta = "") => GET(new Request(`https://lavadero.example/api/estado${consulta}`));
const mandar = (cuerpo: unknown) => POST(new Request("https://lavadero.example/api/comandos", { method: "POST", body: JSON.stringify(cuerpo) }));
const adentro = { usuarioId: "u", rol: "dueno" };

beforeEach(() => vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "abc123"));
afterEach(() => vi.unstubAllEnvs());

describe("S1: el servidor dice su versión en cada respuesta", () => {
  it.each<[string, unknown, () => Promise<Response>, number]>([
    ["/api/estado sin novedades", "sinNovedad", pedirEstado, 204],
    ["/api/estado sin sesión", null, pedirEstado, 401],
    ["/api/estado sin perfil", SIN_PERFIL, pedirEstado, 403],
    ["/api/estado mal pedido", adentro, () => pedirEstado("?desde=x"), 400],
    ["/api/comandos", "conResultados", () => mandar({ comandos: [] }), 200],
    ["/api/comandos sin sesión", null, () => mandar({ comandos: [] }), 401],
    ["/api/comandos mal pedido", adentro, () => mandar("x"), 400],
  ])("%s", async (_, ctx, pedir, status) => {
    sesion.ctx = ctx;
    const r = await pedir();
    expect(r.status).toBe(status);
    expect(r.headers.get(CABECERA_VERSION)).toBe("abc123");
  });

  it("sin VERCEL_GIT_COMMIT_SHA no manda nada", async () => {
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "");
    sesion.ctx = null;
    expect((await pedirEstado()).headers.has(CABECERA_VERSION)).toBe(false);
  });
});
