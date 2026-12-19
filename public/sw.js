// Service worker del Lavadero: que la app abra sin internet (S4, S8).
// Los datos ya viven en IndexedDB; acá solo se guarda la cáscara de la app (igual para todos)
// y sus archivos. Nunca páginas ni respuestas de un usuario: el equipo puede ser compartido.
// Al cambiar este archivo, subir la versión: el nuevo se activa en la próxima recarga
// y borra las cachés viejas.
const CACHE = "lavadero-v2";
const CASCARA = ["/", "/manifest.webmanifest", "/icon.svg", "/icono-192.png", "/icono-512.png"];
// Tope de archivos de /_next/static/: cada deploy trae nombres nuevos y los viejos no se piden más.
const MAX_ARCHIVOS = 150;
const ARCHIVOS = "/_next/static/";

/**
 * Qué hacer con cada pedido:
 * - "red": siempre a la red, nunca se guarda (/api, login, lo que no es GET, con consulta, otras páginas).
 * - "cascara": abrir la app (navegar a /): a la red, y sin internet la última copia de /.
 * - "cache": de la caché primero (archivos de la app, con nombre que cambia en cada versión).
 * - "revalidar": la copia guardada al instante y se actualiza atrás (íconos, manifiesto: mismo nombre siempre).
 */
function estrategia(url, metodo, navegacion) {
  if (metodo !== "GET") return "red";
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return "red";
  // La cáscara se guarda siempre como "/", así ?local=2 no suma entradas.
  if (navegacion) return url.pathname === "/" ? "cascara" : "red";
  // Una entrada por consulta (?_rsc= de Next y otras) haría crecer la caché sin fin.
  if (url.search) return "red";
  if (url.pathname.startsWith(ARCHIVOS)) return "cache";
  if (/\.(png|svg|ico|webmanifest)$/.test(url.pathname)) return "revalidar";
  return "red";
}

/** Solo respuestas buenas, sin redirección (el navegador no la acepta al navegar) y que no sean privadas ni no-store. */
function sePuedeGuardar(respuesta) {
  if (!respuesta.ok || respuesta.redirected) return false;
  return !/no-store|private/i.test(respuesta.headers.get("Cache-Control") ?? "");
}

async function guardar(clave, respuesta) {
  if (!sePuedeGuardar(respuesta)) return;
  const cache = await caches.open(CACHE);
  await cache.put(clave, respuesta);
  if (new URL(typeof clave === "string" ? clave : clave.url, self.location.origin).pathname.startsWith(ARCHIVOS)) await recortar(cache);
}

/** Deja los `MAX_ARCHIVOS` guardados más nuevos (la caché los lista en el orden en que se guardaron). */
async function recortar(cache) {
  const archivos = (await cache.keys()).filter((p) => new URL(p.url).pathname.startsWith(ARCHIVOS));
  const sobran = archivos.slice(0, Math.max(0, archivos.length - MAX_ARCHIVOS));
  await Promise.all(sobran.map((p) => cache.delete(p)));
}

/** Trabajo después de responder: el navegador espera a que termine y un error no rompe nada. */
function atras(evento, trabajo) {
  evento.waitUntil(trabajo.catch(() => {}));
}

async function deLaCache(evento) {
  const pedido = evento.request;
  const guardada = await caches.match(pedido);
  if (guardada) return guardada;
  const respuesta = await fetch(pedido);
  atras(evento, guardar(pedido, respuesta.clone()));
  return respuesta;
}

async function revalidando(evento) {
  const pedido = evento.request;
  const guardada = await caches.match(pedido);
  const nueva = fetch(pedido).then((respuesta) => {
    atras(evento, guardar(pedido, respuesta.clone()));
    return respuesta;
  });
  if (!guardada) return nueva;
  atras(evento, nueva);
  return guardada;
}

async function cascara(evento) {
  try {
    const respuesta = await fetch(evento.request);
    atras(evento, guardar("/", respuesta.clone()));
    return respuesta;
  } catch (error) {
    const guardada = await caches.match("/");
    if (guardada) return guardada;
    throw error;
  }
}

/** Borra las cachés del lavadero que cumplen `seBorra` (las ajenas no se tocan). */
async function borrarCaches(seBorra) {
  const nombres = await caches.keys();
  await Promise.all(nombres.filter((n) => n.startsWith("lavadero-") && seBorra(n)).map((n) => caches.delete(n)));
}

self.addEventListener("install", (evento) => {
  // De a uno: si uno falla (o vino redirigido) se instala igual con el resto.
  const precarga = Promise.all(CASCARA.map((ruta) => fetch(ruta, { cache: "reload" }).then((r) => guardar(ruta, r)).catch(() => {})));
  evento.waitUntil(precarga.then(() => self.skipWaiting()));
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(borrarCaches((n) => n !== CACHE).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (evento) => {
  const url = new URL(evento.request.url);
  if (url.origin !== self.location.origin) return;
  const como = estrategia(url, evento.request.method, evento.request.mode === "navigate");
  if (como === "cache") evento.respondWith(deLaCache(evento));
  else if (como === "revalidar") evento.respondWith(revalidando(evento));
  else if (como === "cascara") evento.respondWith(cascara(evento));
  // "red": no se responde y el navegador va directo a la red.
});

/** Los archivos de la app que la página cargó antes de que existiera el service worker y todavía no están. */
async function guardarFaltantes(urls) {
  const cache = await caches.open(CACHE);
  for (const u of urls) {
    let url;
    try {
      url = new URL(u);
    } catch {
      continue;
    }
    if (url.origin !== self.location.origin || estrategia(url, "GET", false) !== "cache") continue;
    if (await cache.match(u)) continue;
    try {
      const respuesta = await fetch(u);
      if (sePuedeGuardar(respuesta)) await cache.put(u, respuesta);
    } catch {
      // Sin internet o sin lugar: se guarda la próxima vez que se pida.
    }
  }
  await recortar(cache);
}

self.addEventListener("message", (evento) => {
  const datos = evento.data ?? {};
  // La página pregunta la versión para mandar sus archivos una sola vez por versión.
  if (datos.tipo === "version") evento.ports?.[0]?.postMessage(CACHE);
  else if (datos.tipo === "guardar" && Array.isArray(datos.urls)) atras(evento, guardarFaltantes(datos.urls));
  // Al salir: en un equipo compartido no queda nada del que se fue.
  else if (datos.tipo === "limpiar") atras(evento, borrarCaches(() => true));
});
