import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

/** Corre public/sw.js tal cual en un contexto aparte y saca su `estrategia` y su caché. */
function cargarSW() {
  const codigo = readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8");
  const contexto: Record<string, unknown> = {
    URL,
    self: { addEventListener: () => {}, location: { origin: "https://lavadero.app" } },
  };
  // `const` y `function` del script no quedan como propiedades del contexto: se piden al final.
  return runInNewContext(`${codigo}\n;({ estrategia, CACHE });`, contexto) as {
    estrategia: (url: URL, metodo: string) => string;
    CACHE: string;
  };
}

const { estrategia, CACHE } = cargarSW();
const en = (ruta: string) => new URL(ruta, "https://lavadero.app");

describe("service worker: qué hace con cada pedido", () => {
  it("lo de /api (comandos, estado, cron) va siempre a la red", () => {
    expect(estrategia(en("/api/estado?desde=4"), "GET")).toBe("red");
    expect(estrategia(en("/api/comandos"), "POST")).toBe("red");
    expect(estrategia(en("/api/cron/cierre"), "GET")).toBe("red");
    expect(estrategia(en("/api"), "GET")).toBe("red");
  });

  it("el login (Better Auth) va siempre a la red", () => {
    expect(estrategia(en("/api/auth/get-session"), "GET")).toBe("red");
    expect(estrategia(en("/api/auth/sign-in/email"), "POST")).toBe("red");
  });

  it("los archivos de la app (JS, CSS, letras, íconos) salen de la caché primero", () => {
    expect(estrategia(en("/_next/static/chunks/app-1a2b.js"), "GET")).toBe("cache");
    expect(estrategia(en("/_next/static/css/x.css"), "GET")).toBe("cache");
    expect(estrategia(en("/_next/static/media/figtree.woff2"), "GET")).toBe("cache");
    expect(estrategia(en("/icono-192.png"), "GET")).toBe("cache");
    expect(estrategia(en("/icon.svg"), "GET")).toBe("cache");
  });

  it("abrir la app (navegar) va a la red y sin internet usa la copia guardada", () => {
    expect(estrategia(en("/"), "GET")).toBe("red-o-cache");
    expect(estrategia(en("/?local=2"), "GET")).toBe("red-o-cache");
    expect(estrategia(en("/manifest.webmanifest"), "GET")).toBe("red-o-cache");
  });

  it("lo que no es GET nunca se guarda", () => {
    expect(estrategia(en("/"), "POST")).toBe("red");
    expect(estrategia(en("/_next/static/chunks/a.js"), "HEAD")).toBe("red");
  });

  it("la caché lleva versión en el nombre", () => {
    expect(CACHE).toMatch(/^lavadero-v\d+$/);
  });
});
