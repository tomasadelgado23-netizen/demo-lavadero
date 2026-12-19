import { describe, expect, it, vi } from "vitest";
import { CLAVE_ARCHIVOS, limpiarCacheDeLaApp, mandarArchivosUnaVez, pedirVersion } from "./cliente";

function almacenFalso() {
  const m = new Map<string, string>();
  return {
    m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

describe("página: archivos para el service worker", () => {
  it("los manda una sola vez por versión del service worker", () => {
    const almacen = almacenFalso();
    const sw = { postMessage: vi.fn() };
    const urls = vi.fn(() => ["https://lavadero.app/_next/static/chunks/a.js"]);
    mandarArchivosUnaVez({ version: "lavadero-v2", almacen, sw, urls });
    mandarArchivosUnaVez({ version: "lavadero-v2", almacen, sw, urls });
    expect(sw.postMessage).toHaveBeenCalledTimes(1);
    expect(sw.postMessage).toHaveBeenCalledWith({ tipo: "guardar", urls: ["https://lavadero.app/_next/static/chunks/a.js"] }, []);
    expect(urls).toHaveBeenCalledTimes(1);
    expect(almacen.m.get(CLAVE_ARCHIVOS)).toBe("lavadero-v2");
    mandarArchivosUnaVez({ version: "lavadero-v3", almacen, sw, urls });
    expect(sw.postMessage).toHaveBeenCalledTimes(2);
    expect(almacen.m.get(CLAVE_ARCHIVOS)).toBe("lavadero-v3");
  });

  it("pide la versión por un puerto y, si el service worker no contesta, da null", async () => {
    const contesta = {
      postMessage: (_m: unknown, puertos: MessagePort[]) => puertos[0].postMessage("lavadero-v2"),
    };
    await expect(pedirVersion(contesta, 1000)).resolves.toBe("lavadero-v2");
    await expect(pedirVersion({ postMessage: () => {} }, 10)).resolves.toBeNull();
  });
});

describe("página: limpiar al salir", () => {
  it("le pide al service worker que borre las cachés y olvida que ya mandó los archivos", async () => {
    const almacen = almacenFalso();
    almacen.setItem(CLAVE_ARCHIVOS, "lavadero-v2");
    const activo = { postMessage: vi.fn() };
    await limpiarCacheDeLaApp({ getRegistration: async () => ({ active: activo }) }, almacen);
    expect(activo.postMessage).toHaveBeenCalledWith({ tipo: "limpiar" }, []);
    expect(almacen.m.has(CLAVE_ARCHIVOS)).toBe(false);
  });

  it("sin service worker, o si algo falla, no tira (salir ya salió)", async () => {
    await expect(limpiarCacheDeLaApp(undefined, undefined)).resolves.toBeUndefined();
    await expect(limpiarCacheDeLaApp({ getRegistration: async () => undefined }, almacenFalso())).resolves.toBeUndefined();
    const roto = {
      ...almacenFalso(),
      removeItem: () => {
        throw new Error("bloqueado");
      },
    };
    await expect(limpiarCacheDeLaApp({ getRegistration: () => Promise.reject(new Error("x")) }, roto)).resolves.toBeUndefined();
  });
});
