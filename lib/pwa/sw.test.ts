import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const ORIGEN = "https://lavadero.app";
const codigo = readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8");

type Pedido = { url: string; method: string; mode: string };
type Evento = Record<string, unknown> & { waitUntil: (p: Promise<unknown>) => void; respondWith: (p: Promise<Response>) => void };
type Red = (url: string) => Promise<Response>;

const clave = (p: string | { url: string }) => new URL(typeof p === "string" ? p : p.url, ORIGEN).href;

/**
 * Corre public/sw.js tal cual en un contexto aparte, con la caché, la red y los
 * eventos de mentira. `red` decide qué contesta la red (tirar = sin internet).
 */
function montarSW(red: Red = async () => new Response("ok")) {
  const almacen = new Map<string, Map<string, Response>>();
  const fallaPut = { activa: false };
  const abrir = (nombre: string) => {
    if (!almacen.has(nombre)) almacen.set(nombre, new Map());
    const m = almacen.get(nombre)!;
    return {
      match: async (p: string | Pedido) => m.get(clave(p))?.clone(),
      put: async (p: string | Pedido, r: Response) => {
        if (fallaPut.activa) throw new Error("cuota llena");
        // Como la Cache API: lo que se vuelve a guardar queda último.
        m.delete(clave(p));
        m.set(clave(p), r);
      },
      delete: async (p: string | Pedido) => m.delete(clave(p)),
      keys: async () => [...m.keys()].map((url) => ({ url })),
    };
  };
  const caches = {
    open: async (nombre: string) => abrir(nombre),
    keys: async () => [...almacen.keys()],
    delete: async (nombre: string) => almacen.delete(nombre),
    match: async (p: string | Pedido) => {
      for (const m of almacen.values()) {
        const r = m.get(clave(p));
        if (r) return r.clone();
      }
      return undefined;
    },
  };
  const oyentes: Record<string, (e: Evento) => void> = {};
  const pedidos: string[] = [];
  const self = {
    addEventListener: (tipo: string, f: (e: Evento) => void) => (oyentes[tipo] = f),
    location: { origin: ORIGEN },
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: vi.fn(async () => {}) },
  };
  const fetch = async (p: string | Pedido) => {
    pedidos.push(clave(p));
    return red(clave(p));
  };
  // `const` y `function` del script no quedan como propiedades del contexto: se piden al final.
  const sw = runInNewContext(`${codigo}\n;({ estrategia, CACHE, CASCARA, MAX_ARCHIVOS });`, { URL, Response, self, caches, fetch, console }) as {
    estrategia: (url: URL, metodo: string, navegacion: boolean) => string;
    CACHE: string;
    CASCARA: string[];
    MAX_ARCHIVOS: number;
  };

  /** Dispara un evento y espera la respuesta y todo lo que quedó en `waitUntil` (también lo que se sumó después). */
  async function disparar(tipo: string, extra: Record<string, unknown> = {}) {
    const esperas: Promise<unknown>[] = [];
    let respuesta: Promise<Response> | undefined;
    oyentes[tipo]({ ...extra, waitUntil: (p) => esperas.push(p), respondWith: (p) => (respuesta = p) });
    const resultado = respuesta ? await respuesta.then((r) => ({ r }), (error: unknown) => ({ error })) : undefined;
    let vistas = -1;
    let estados: PromiseSettledResult<unknown>[] = [];
    while (vistas !== esperas.length) {
      vistas = esperas.length;
      estados = await Promise.allSettled(esperas);
    }
    return { respondio: respuesta !== undefined, resultado, esperas: estados };
  }

  const pedir = (ruta: string, navegar = false) =>
    disparar("fetch", { request: { url: clave(ruta), method: "GET", mode: navegar ? "navigate" : "cors" } });
  const guardado = (ruta: string) => almacen.get(sw.CACHE)?.get(clave(ruta))?.clone();
  return { sw, almacen, pedidos, self, disparar, pedir, guardado, fallaPut, abrir };
}

const { estrategia, CACHE } = montarSW().sw;
const en = (ruta: string) => new URL(ruta, ORIGEN);
const conControl = (cuerpo: string, control: string) => new Response(cuerpo, { headers: { "Cache-Control": control } });
/** Como en el navegador: la copia (`clone`) de una respuesta redirigida también lo está. */
const marcarRedirigida = (r: Response): Response => {
  const copiar = r.clone.bind(r);
  return Object.defineProperties(r, { redirected: { value: true }, clone: { value: () => marcarRedirigida(copiar()) } });
};
const redirigida = (cuerpo: string) => marcarRedirigida(new Response(cuerpo));
const sinInternet: Red = async () => {
  throw new TypeError("Failed to fetch");
};
const texto = async (r: Response | undefined) => (r ? r.text() : undefined);

describe("service worker: qué hace con cada pedido", () => {
  it("lo de /api (comandos, estado, cron) va siempre a la red", () => {
    expect(estrategia(en("/api/estado?desde=4"), "GET", false)).toBe("red");
    expect(estrategia(en("/api/comandos"), "POST", false)).toBe("red");
    expect(estrategia(en("/api/cron/cierre"), "GET", false)).toBe("red");
    expect(estrategia(en("/api"), "GET", false)).toBe("red");
    expect(estrategia(en("/api/estado"), "GET", true)).toBe("red");
  });

  it("el login (Better Auth) va siempre a la red", () => {
    expect(estrategia(en("/api/auth/get-session"), "GET", false)).toBe("red");
    expect(estrategia(en("/api/auth/sign-in/email"), "POST", false)).toBe("red");
  });

  it("los archivos de la app con nombre por versión (JS, CSS, letras) salen de la caché primero", () => {
    expect(estrategia(en("/_next/static/chunks/app-1a2b.js"), "GET", false)).toBe("cache");
    expect(estrategia(en("/_next/static/css/x.css"), "GET", false)).toBe("cache");
    expect(estrategia(en("/_next/static/media/figtree.woff2"), "GET", false)).toBe("cache");
  });

  it("íconos y manifiesto (mismo nombre en cada versión) salen de la caché y se actualizan atrás", () => {
    expect(estrategia(en("/icono-192.png"), "GET", false)).toBe("revalidar");
    expect(estrategia(en("/icon.svg"), "GET", false)).toBe("revalidar");
    expect(estrategia(en("/manifest.webmanifest"), "GET", false)).toBe("revalidar");
  });

  it("con consulta (?…) no se guarda nada: una entrada por consulta crecería sin fin", () => {
    expect(estrategia(en("/_next/static/chunks/a.js?v=1"), "GET", false)).toBe("red");
    expect(estrategia(en("/icon.svg?abc"), "GET", false)).toBe("red");
    expect(estrategia(en("/?_rsc=1x2y"), "GET", false)).toBe("red");
  });

  it("abrir la app (navegar a /) usa la cáscara, también con consulta; otras páginas van a la red", () => {
    expect(estrategia(en("/"), "GET", true)).toBe("cascara");
    expect(estrategia(en("/?local=2"), "GET", true)).toBe("cascara");
    expect(estrategia(en("/otra"), "GET", true)).toBe("red");
    expect(estrategia(en("/otra"), "GET", false)).toBe("red");
    expect(estrategia(en("/"), "GET", false)).toBe("red");
  });

  it("lo que no es GET nunca se guarda", () => {
    expect(estrategia(en("/"), "POST", true)).toBe("red");
    expect(estrategia(en("/_next/static/chunks/a.js"), "HEAD", false)).toBe("red");
  });

  it("la caché lleva versión en el nombre, y cambió para borrar la v1 (guardaba páginas de cualquiera)", () => {
    expect(CACHE).toMatch(/^lavadero-v\d+$/);
    expect(CACHE).not.toBe("lavadero-v1");
  });
});

describe("service worker: la cáscara (abrir la app)", () => {
  it("con internet la trae de la red y la guarda como /, aunque se abra con consulta", async () => {
    const t = montarSW(async () => new Response("pagina nueva"));
    const { resultado } = await t.pedir("/?local=2", true);
    expect(await texto((resultado as { r: Response }).r)).toBe("pagina nueva");
    expect(t.pedidos).toEqual([clave("/?local=2")]);
    expect(await texto(t.guardado("/"))).toBe("pagina nueva");
    expect(t.guardado("/?local=2")).toBeUndefined();
  });

  it("sin internet abre la última copia guardada", async () => {
    let red: Red = async () => new Response("copia");
    const t = montarSW((u) => red(u));
    await t.pedir("/", true);
    red = sinInternet;
    const { resultado } = await t.pedir("/?local=1", true);
    expect(await texto((resultado as { r: Response }).r)).toBe("copia");
  });

  it("sin internet y sin copia, falla como sin service worker", async () => {
    const t = montarSW(sinInternet);
    const { resultado } = await t.pedir("/", true);
    expect(resultado).toHaveProperty("error");
  });

  it("no guarda respuestas privadas o no-store", async () => {
    for (const control of ["private, max-age=0", "no-store", "no-cache, NO-STORE"]) {
      const t = montarSW(async () => conControl("de alguien", control));
      await t.pedir("/", true);
      expect(t.guardado("/")).toBeUndefined();
    }
    const t = montarSW(async () => conControl("publica", "public, max-age=0, must-revalidate"));
    await t.pedir("/", true);
    expect(await texto(t.guardado("/"))).toBe("publica");
  });

  it("no guarda una respuesta redirigida (el navegador la rechaza al navegar): sin internet queda la copia buena", async () => {
    let red: Red = async () => new Response("buena");
    const t = montarSW((u) => red(u));
    await t.pedir("/", true);
    red = async () => redirigida("redirigida");
    await t.pedir("/", true);
    expect(await texto(t.guardado("/"))).toBe("buena");
    red = sinInternet;
    const { resultado } = await t.pedir("/", true);
    expect(await texto((resultado as { r: Response }).r)).toBe("buena");
  });

  it("otra página no se intercepta ni se guarda", async () => {
    const t = montarSW();
    const { respondio } = await t.pedir("/otra", true);
    expect(respondio).toBe(false);
    expect(t.almacen.size).toBe(0);
  });
});

describe("service worker: archivos de la app", () => {
  it("la primera vez los trae de la red y los guarda; después salen de la caché sin red", async () => {
    const t = montarSW(async () => new Response("js"));
    await t.pedir("/_next/static/chunks/a.js");
    expect(await texto(t.guardado("/_next/static/chunks/a.js"))).toBe("js");
    const { resultado } = await t.pedir("/_next/static/chunks/a.js");
    expect(await texto((resultado as { r: Response }).r)).toBe("js");
    expect(t.pedidos).toHaveLength(1);
  });

  it("no guarda errores, no-store ni privados", async () => {
    const t = montarSW(async (u) =>
      u.endsWith("a.js") ? new Response("x", { status: 404 }) : u.endsWith("b.js") ? conControl("x", "no-store") : conControl("x", "private"),
    );
    for (const n of ["a", "b", "c"]) await t.pedir(`/_next/static/chunks/${n}.js`);
    expect(t.almacen.get(CACHE)?.size ?? 0).toBe(0);
  });

  it("con consulta no se interceptan ni se guardan", async () => {
    const t = montarSW();
    const { respondio } = await t.pedir("/_next/static/chunks/a.js?dpl=1");
    expect(respondio).toBe(false);
    expect(t.almacen.size).toBe(0);
  });

  it("la caché de archivos tiene tope: se borran los más viejos y la cáscara queda", async () => {
    const t = montarSW();
    const { MAX_ARCHIVOS } = t.sw;
    await t.pedir("/", true);
    for (let i = 0; i < MAX_ARCHIVOS + 3; i++) await t.pedir(`/_next/static/chunks/${i}.js`);
    const guardados = [...t.almacen.get(CACHE)!.keys()];
    expect(guardados.filter((u) => u.includes("/_next/static/"))).toHaveLength(MAX_ARCHIVOS);
    expect(t.guardado("/_next/static/chunks/0.js")).toBeUndefined();
    expect(t.guardado("/_next/static/chunks/2.js")).toBeUndefined();
    expect(t.guardado("/_next/static/chunks/3.js")).toBeDefined();
    expect(t.guardado(`/_next/static/chunks/${MAX_ARCHIVOS + 2}.js`)).toBeDefined();
    expect(t.guardado("/")).toBeDefined();
  });

  it("guardar va dentro de waitUntil y, si falla, la respuesta llega igual y nada queda rechazado", async () => {
    const t = montarSW(async () => new Response("js"));
    t.fallaPut.activa = true;
    const { resultado, esperas } = await t.pedir("/_next/static/chunks/a.js");
    expect(await texto((resultado as { r: Response }).r)).toBe("js");
    expect(esperas.length).toBeGreaterThan(0);
    expect(esperas.every((e) => e.status === "fulfilled")).toBe(true);
  });
});

describe("service worker: íconos (se actualizan atrás)", () => {
  it("devuelve la copia guardada al instante y la reemplaza con la nueva de la red", async () => {
    let version = "1";
    const t = montarSW(async () => new Response(`icono ${version}`));
    await t.pedir("/icono-192.png");
    version = "2";
    const { resultado } = await t.pedir("/icono-192.png");
    expect(await texto((resultado as { r: Response }).r)).toBe("icono 1");
    expect(await texto(t.guardado("/icono-192.png"))).toBe("icono 2");
  });

  it("sin copia, de la red; sin internet y con copia, la copia y nada rechazado", async () => {
    let red: Red = async () => new Response("icono");
    const t = montarSW((u) => red(u));
    const primera = await t.pedir("/icon.svg");
    expect(await texto((primera.resultado as { r: Response }).r)).toBe("icono");
    red = sinInternet;
    const { resultado, esperas } = await t.pedir("/icon.svg");
    expect(await texto((resultado as { r: Response }).r)).toBe("icono");
    expect(esperas.every((e) => e.status === "fulfilled")).toBe(true);
  });
});

describe("service worker: instalar y activar", () => {
  it("al instalar guarda la cáscara y se activa enseguida", async () => {
    const t = montarSW(async (u) => new Response(`de ${new URL(u).pathname}`));
    await t.disparar("install");
    for (const ruta of t.sw.CASCARA) expect(await texto(t.guardado(ruta))).toBe(`de ${ruta}`);
    expect(t.self.skipWaiting).toHaveBeenCalled();
  });

  it("al instalar no guarda / si vino redirigido, y un archivo que falla no frena la instalación", async () => {
    const t = montarSW(async (u) => {
      const ruta = new URL(u).pathname;
      if (ruta === "/") return redirigida("login");
      if (ruta === "/icono-512.png") throw new TypeError("Failed to fetch");
      return new Response("ok");
    });
    const { esperas } = await t.disparar("install");
    expect(esperas.every((e) => e.status === "fulfilled")).toBe(true);
    expect(t.guardado("/")).toBeUndefined();
    expect(t.guardado("/icono-512.png")).toBeUndefined();
    expect(t.guardado("/icono-192.png")).toBeDefined();
    expect(t.self.skipWaiting).toHaveBeenCalled();
    // Y sin internet, abrir la app falla como sin service worker (no sirve la redirigida).
    const sinRed = montarSW(sinInternet);
    expect((await sinRed.pedir("/", true)).resultado).toHaveProperty("error");
  });

  it("al activar borra las cachés viejas del lavadero, deja la actual y las ajenas, y toma las pestañas", async () => {
    const t = montarSW();
    for (const n of ["lavadero-v1", "lavadero-v0", CACHE, "otra-cosa"]) await t.abrir(n).put("/", new Response("x"));
    await t.disparar("activate");
    expect([...t.almacen.keys()].sort()).toEqual([CACHE, "otra-cosa"].sort());
    expect(t.self.clients.claim).toHaveBeenCalled();
  });
});

describe("service worker: mensajes de la página", () => {
  const archivo = (n: string) => `${ORIGEN}/_next/static/chunks/${n}.js`;

  it("«guardar» guarda solo archivos de la app de este sitio, sin consulta, y salta los que ya tiene", async () => {
    const t = montarSW(async (u) => new Response(`de ${u}`));
    await t.pedir("/_next/static/chunks/ya.js");
    t.pedidos.length = 0;
    const urls = [
      archivo("ya"),
      archivo("nuevo"),
      `${archivo("con")}?v=1`,
      "https://otro.sitio/_next/static/chunks/x.js",
      `${ORIGEN}/api/estado`,
      `${ORIGEN}/icono-192.png`,
      `${ORIGEN}/`,
      "no es una url",
    ];
    const { esperas } = await t.disparar("message", { data: { tipo: "guardar", urls } });
    expect(esperas.every((e) => e.status === "fulfilled")).toBe(true);
    expect(t.pedidos).toEqual([archivo("nuevo")]);
    expect([...t.almacen.get(CACHE)!.keys()].sort()).toEqual([archivo("nuevo"), archivo("ya")]);
  });

  it("«guardar» no guarda respuestas no-store ni falla si la red falla", async () => {
    const t = montarSW(async (u) => (u.endsWith("a.js") ? conControl("x", "no-store") : sinInternet(u)));
    const { esperas } = await t.disparar("message", { data: { tipo: "guardar", urls: [archivo("a"), archivo("b")] } });
    expect(esperas.every((e) => e.status === "fulfilled")).toBe(true);
    expect(t.almacen.get(CACHE)?.size ?? 0).toBe(0);
  });

  it("«version» contesta el nombre de la caché por el puerto", async () => {
    const t = montarSW();
    const puerto = { postMessage: vi.fn() };
    await t.disparar("message", { data: { tipo: "version" }, ports: [puerto] });
    expect(puerto.postMessage).toHaveBeenCalledWith(CACHE);
  });

  it("«limpiar» (al salir) borra todas las cachés del lavadero y deja las ajenas", async () => {
    const t = montarSW();
    await t.pedir("/", true);
    await t.pedir("/_next/static/chunks/a.js");
    await t.abrir("lavadero-v1").put("/", new Response("vieja"));
    await t.abrir("otra-cosa").put("/", new Response("ajena"));
    const { esperas } = await t.disparar("message", { data: { tipo: "limpiar" } });
    expect(esperas.every((e) => e.status === "fulfilled")).toBe(true);
    expect([...t.almacen.keys()]).toEqual(["otra-cosa"]);
  });

  it("mensajes desconocidos o vacíos no hacen nada", async () => {
    const t = montarSW();
    await t.disparar("message", { data: null });
    await t.disparar("message", { data: { tipo: "otro" } });
    await t.disparar("message", { data: { tipo: "guardar", urls: "no" } });
    expect(t.pedidos).toEqual([]);
    expect(t.almacen.size).toBe(0);
  });
});
