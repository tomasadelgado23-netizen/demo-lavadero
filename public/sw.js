// Service worker del Lavadero: que la app abra sin internet (S4, S8).
// Los datos ya viven en IndexedDB; acá solo se guarda la cáscara de la app.
// Al cambiar este archivo, subir la versión: el nuevo se activa en la próxima recarga
// y borra las cachés viejas.
const CACHE = "lavadero-v1";
const CASCARA = ["/", "/manifest.webmanifest", "/icon.svg", "/icono-192.png", "/icono-512.png"];

/**
 * Qué hacer con cada pedido:
 * - "red": siempre a la red, nunca se guarda (/api, login, lo que no es GET).
 * - "cache": de la caché primero (archivos de la app, con nombre que cambia en cada versión).
 * - "red-o-cache": a la red, y sin internet la última copia (abrir la app).
 */
function estrategia(url, metodo) {
  if (metodo !== "GET") return "red";
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return "red";
  if (url.pathname.startsWith("/_next/static/")) return "cache";
  if (/\.(png|svg|ico|woff2?)$/.test(url.pathname)) return "cache";
  return "red-o-cache";
}

async function deLaCache(pedido) {
  const guardada = await caches.match(pedido);
  if (guardada) return guardada;
  const respuesta = await fetch(pedido);
  if (respuesta.ok) (await caches.open(CACHE)).put(pedido, respuesta.clone());
  return respuesta;
}

async function deLaRed(pedido) {
  try {
    const respuesta = await fetch(pedido);
    if (respuesta.ok) (await caches.open(CACHE)).put(pedido, respuesta.clone());
    return respuesta;
  } catch (error) {
    const guardada = (await caches.match(pedido, { ignoreSearch: true })) ?? (pedido.mode === "navigate" ? await caches.match("/") : undefined);
    if (guardada) return guardada;
    throw error;
  }
}

self.addEventListener("install", (evento) => {
  evento.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(CASCARA)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nombres) => Promise.all(nombres.filter((n) => n.startsWith("lavadero-") && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (evento) => {
  const url = new URL(evento.request.url);
  if (url.origin !== self.location.origin) return;
  const como = estrategia(url, evento.request.method);
  if (como === "cache") evento.respondWith(deLaCache(evento.request));
  else if (como === "red-o-cache") evento.respondWith(deLaRed(evento.request));
  // "red": no se responde y el navegador va directo a la red.
});

// La primera vez, la página ya cargó sus archivos antes de que existiera el service worker:
// la página manda la lista y se guardan, así la próxima apertura sin internet anda.
self.addEventListener("message", (evento) => {
  if (evento.data?.tipo !== "guardar") return;
  const urls = evento.data.urls.filter((u) => {
    const url = new URL(u);
    return url.origin === self.location.origin && estrategia(url, "GET") === "cache";
  });
  evento.waitUntil(caches.open(CACHE).then((cache) => Promise.all(urls.map((u) => cache.add(u).catch(() => {})))));
});
