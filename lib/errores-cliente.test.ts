import { describe, expect, it, vi } from "vitest";
import { MAX_POR_CARGA, armarReporte, crearReportero } from "./errores-cliente";

const entorno = { ruta: "/", userAgent: "Mozilla/5.0 (iPad)", appVersion: "76ef9c7" };

describe("armarReporte", () => {
  it("de un Error: mensaje, stack recortado a 2000 y digest", () => {
    const error = Object.assign(new Error("se rompió"), { digest: "abc" });
    error.stack = "s".repeat(3000);
    expect(armarReporte(error, entorno)).toEqual({
      message: "se rompió",
      stack: "s".repeat(2000),
      digest: "abc",
      url: "/",
      userAgent: "Mozilla/5.0 (iPad)",
      appVersion: "76ef9c7",
    });
  });

  it("la ruta va sin consulta ni ancla", () => {
    expect(armarReporte(new Error("x"), { ...entorno, ruta: "/clientes?tel=351#a" }).url).toBe("/clientes");
  });

  it("sin versión ni stack, no los manda", () => {
    const error = new Error("x");
    error.stack = undefined;
    const r = armarReporte(error, { ruta: "/", userAgent: "ua" });
    expect(r).not.toHaveProperty("stack");
    expect(r).not.toHaveProperty("appVersion");
    expect(r).not.toHaveProperty("digest");
  });

  it.each([
    ["un texto", "falló", "falló"],
    ["un objeto", { codigo: 1 }, '{"codigo":1}'],
    ["undefined", undefined, "undefined"],
    ["un mensaje vacío", new Error(""), "Error"],
  ])("lo que no es un Error con mensaje (%s) también tiene mensaje", (_caso, valor, mensaje) => {
    expect(armarReporte(valor, entorno).message).toBe(mensaje);
  });

  it("recorta el mensaje a 500", () => {
    expect(armarReporte("m".repeat(900), entorno).message).toHaveLength(500);
  });
});

describe("crearReportero", () => {
  const reporte = (message: string) => ({ message, url: "/", userAgent: "ua" });

  it("no manda dos veces el mismo error", () => {
    const enviar = vi.fn();
    const reportar = crearReportero(enviar);
    expect(reportar(reporte("a"))).toBe(true);
    expect(reportar(reporte("a"))).toBe(false);
    expect(enviar).toHaveBeenCalledTimes(1);
  });

  it(`manda a lo sumo ${MAX_POR_CARGA} por carga de página`, () => {
    expect(MAX_POR_CARGA).toBe(5);
    const enviar = vi.fn();
    const reportar = crearReportero(enviar);
    for (let i = 0; i < 8; i++) reportar(reporte(`e${i}`));
    expect(enviar).toHaveBeenCalledTimes(5);
    expect(enviar.mock.calls.map(([r]) => r.message)).toEqual(["e0", "e1", "e2", "e3", "e4"]);
  });

  it("si mandar falla, no rompe", () => {
    const reportar = crearReportero(() => {
      throw new Error("sin red");
    });
    expect(() => reportar(reporte("a"))).not.toThrow();
  });
});

describe("dos errores del servidor con el mismo mensaje", () => {
  it("con digest distinto se mandan los dos", () => {
    const mandados: string[] = [];
    const reportar = crearReportero((r) => mandados.push(r.digest ?? ""));
    expect(reportar({ message: "An error occurred", digest: "uno" } as never)).toBe(true);
    expect(reportar({ message: "An error occurred", digest: "dos" } as never)).toBe(true);
    expect(reportar({ message: "An error occurred", digest: "dos" } as never)).toBe(false);
    expect(mandados).toEqual(["uno", "dos"]);
  });
});

