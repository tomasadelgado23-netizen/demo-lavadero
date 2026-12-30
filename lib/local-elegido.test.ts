import { afterEach, describe, expect, it, vi } from "vitest";
import { CLAVE_LOCAL, localGuardado } from "./local-elegido";

// S32: el encargado elige el local una vez y la demo se acuerda (T46).
describe("el local elegido al entrar", () => {
  it("lee el local que se guardó", () => {
    expect(localGuardado("1")).toBe(1);
    expect(localGuardado("2")).toBe(2);
  });

  it("sin nada guardado, todavía no eligió: se muestra «¿En qué local estás?»", () => {
    expect(localGuardado(null)).toBeNull();
    expect(localGuardado("")).toBeNull();
  });

  it("lo que no es un local se ignora y se vuelve a preguntar", () => {
    for (const raro of ["3", "0", "-1", "1.5", "local 1", " 1", "ambos", "null", "{}"]) {
      expect(localGuardado(raro)).toBeNull();
    }
  });

  it("tiene su propia clave, aparte de la del estado de la demo", () => {
    expect(CLAVE_LOCAL).toBe("demo-lavadero:local");
  });
});

describe("S3: al recargarse, cada pestaña sigue en su local", () => {
  const memoria = (inicial?: string) => {
    const m = new Map<string, string>(inicial === undefined ? [] : [[CLAVE_LOCAL, inicial]]);
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  };
  /** Una carga de página: el módulo de nuevo, con lo guardado. */
  const abrir = async (equipo: object, pestana: object) => {
    vi.resetModules();
    vi.stubGlobal("localStorage", equipo);
    vi.stubGlobal("sessionStorage", pestana);
    return import("./local-elegido");
  };
  afterEach(() => vi.unstubAllGlobals());

  it("otra pestaña que eligió el otro local no la cambia", async () => {
    const equipo = memoria();
    const [a, b] = [memoria(), memoria()];
    (await abrir(equipo, a)).elegirLocal(1);
    (await abrir(equipo, b)).elegirLocal(2);
    expect((await abrir(equipo, a)).leerLocal()).toBe(1);
    expect((await abrir(equipo, b)).leerLocal()).toBe(2);
    // Una pestaña nueva toma el último, como siempre.
    expect((await abrir(equipo, memoria())).leerLocal()).toBe(2);
  });

  it("tampoco si no lo eligió ella: lo leyó del equipo al abrirse", async () => {
    const equipo = memoria("1");
    const a = memoria();
    expect((await abrir(equipo, a)).leerLocal()).toBe(1);
    (await abrir(equipo, memoria())).elegirLocal(2);
    expect((await abrir(equipo, a)).leerLocal()).toBe(1);
  });

  it("«Cambiar de local» lo olvida, y sin permiso para guardar no se rompe", async () => {
    const equipo = memoria("1");
    const a = memoria("1");
    (await abrir(equipo, a)).elegirLocal(null);
    expect((await abrir(equipo, a)).leerLocal()).toBeNull();
    const prohibido = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); }, removeItem: () => { throw new Error("no"); } };
    expect((await abrir(memoria("2"), prohibido)).leerLocal()).toBe(2);
    expect((await abrir(prohibido, prohibido)).leerLocal()).toBeNull();
  });
});
