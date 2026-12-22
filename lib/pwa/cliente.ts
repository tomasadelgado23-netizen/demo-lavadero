/** Lo que la página le dice al service worker (public/sw.js). Sin DOM: se le pasa lo que usa. */

/** En localStorage: la versión del service worker a la que ya se le mandaron los archivos. */
export const CLAVE_ARCHIVOS = "lavadero-sw-archivos";

type Destino = { postMessage(mensaje: unknown, transferir: Transferable[]): void };

/** La versión (nombre de la caché) del service worker, o `null` si no contesta a tiempo (uno viejo no sabe). */
export function pedirVersion(sw: Destino, plazoMs = 3000): Promise<string | null> {
  return new Promise((resolver) => {
    const canal = new MessageChannel();
    const fin = (version: string | null) => {
      clearTimeout(plazo);
      canal.port1.close();
      resolver(version);
    };
    const plazo = setTimeout(() => fin(null), plazoMs);
    canal.port1.onmessage = (e) => fin(typeof e.data === "string" ? e.data : null);
    sw.postMessage({ tipo: "version" }, [canal.port2]);
  });
}

/**
 * La primera vez, la página ya cargó sus archivos antes de que existiera el service worker:
 * le manda la lista para que los guarde. Una sola vez por versión, no en cada apertura.
 */
export function mandarArchivosUnaVez(o: {
  version: string;
  almacen: Pick<Storage, "getItem" | "setItem">;
  sw: Destino;
  urls: () => string[];
}) {
  if (o.almacen.getItem(CLAVE_ARCHIVOS) === o.version) return;
  o.sw.postMessage({ tipo: "guardar", urls: o.urls() }, []);
  o.almacen.setItem(CLAVE_ARCHIVOS, o.version);
}

/**
 * Al salir (S3): el service worker borra sus cachés, así en un equipo compartido
 * no queda nada del que se fue. Nunca tira: la sesión ya se cerró.
 */
export async function limpiarCacheDeLaApp(
  sw: { getRegistration(): Promise<{ active: Destino | null } | undefined> } | undefined = typeof navigator === "undefined"
    ? undefined
    : navigator.serviceWorker,
  almacen: Pick<Storage, "removeItem"> | undefined = typeof localStorage === "undefined" ? undefined : localStorage,
) {
  try {
    almacen?.removeItem(CLAVE_ARCHIVOS);
  } catch {}
  try {
    (await sw?.getRegistration())?.active?.postMessage({ tipo: "limpiar" }, []);
  } catch {}
}
