import { CABECERA_VERSION } from "@/lib/actualizacion/version";
import { authCliente } from "@/lib/auth-cliente";
import type { Comando } from "@/lib/comandos";
import type { Base, Desde, Resultado } from "./cola";
import { desfaseConServidor, estadoDelReloj, type EstadoReloj } from "./reloj";
import { DemasiadosIntentos, FallaDelServidor, LoteRechazado, SinPerfil, SinSesion, TiempoAgotado, type Red } from "./sincronizador";

/** Cuánto se espera a `/api/comandos` y `/api/estado`, y a Better Auth. */
const PLAZO_SERVIDOR_MS = 15_000;
const PLAZO_AUTH_MS = 10_000;

/**
 * Corre el pedido con un plazo: si no termina a tiempo, se aborta y tira
 * `TiempoAgotado` (se reintenta, como sin red). Así ningún pedido colgado
 * traba la sincronización para siempre.
 */
async function conPlazo<T>(ms: number, pedir: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const control = new AbortController();
  let plazo: ReturnType<typeof setTimeout> | undefined;
  const vencido = new Promise<never>((_, fallar) => {
    plazo = setTimeout(() => {
      const error = new TiempoAgotado();
      fallar(error);
      control.abort(error);
    }, ms);
  });
  try {
    return await Promise.race([pedir(control.signal), vencido]);
  } finally {
    clearTimeout(plazo);
  }
}

/*
 * El reloj del equipo contra el del servidor (prueba profunda, D1): cada
 * respuesta trae el header `Date`. Si difieren más de 10 min, la conexión lo
 * avisa: con la fecha mal, lo adelantado entra con la hora del servidor y lo
 * atrasado cae en otro día.
 */
let reloj: EstadoReloj = null;
const oyentesDelReloj = new Set<() => void>();
function anotarReloj(r: Response) {
  const desfase = desfaseConServidor(r.headers.get("date"), Date.now());
  if (desfase === null) return;
  const nuevo = estadoDelReloj(desfase);
  if (nuevo === reloj) return;
  reloj = nuevo;
  oyentesDelReloj.forEach((o) => o());
}
/** Cómo está el reloj del equipo según la última respuesta del servidor. */
export const relojDelEquipo = () => reloj;
export function suscribirReloj(oyente: () => void) {
  oyentesDelReloj.add(oyente);
  return () => void oyentesDelReloj.delete(oyente);
}

/*
 * La versión que corre en el servidor, para actualizarse sola (`lib/actualizacion`).
 * Solo de una respuesta buena; si esa no la dice, no se sabe.
 */
let version: string | null = null;
function anotarVersion(r: Response) {
  if (r.ok) version = r.headers.get(CABECERA_VERSION);
}
export const versionDelServidor = () => version;

/**
 * 401: sin sesión; 403 `sin_perfil`: el usuario no tiene local; 400/403: el
 * lote no va; cualquier otro error (`FallaDelServidor`) se reintenta en la vuelta siguiente.
 */
async function revisar(r: Response) {
  if (r.status === 401) throw new SinSesion();
  if (r.status === 403 && ((await r.json().catch(() => null)) as { codigo?: unknown } | null)?.codigo === "sin_perfil") throw new SinPerfil();
  if (r.status === 400 || r.status === 403) throw new LoteRechazado("El servidor no aceptó estos cambios.");
  if (!r.ok) throw new FallaDelServidor(r.status);
}

/** Un error de Better Auth que no es «mail o clave»: sin internet o el servidor caído. */
class SinRespuesta extends Error {
  constructor(status: number) {
    super(`Better Auth contestó ${status}.`);
    this.name = "SinRespuesta";
  }
}

/** El servidor de verdad: Better Auth, `POST /api/comandos` y `GET /api/estado`, con la cookie de la sesión. */
export const redHttp: Red = {
  async quien() {
    const { data, error } = await conPlazo(PLAZO_AUTH_MS, (signal) => authCliente.getSession({ fetchOptions: { signal } }));
    // 401: la sesión no va (vencida o borrada): es «Entrar», no la conexión.
    if (error?.status === 401) throw new SinSesion();
    if (error) throw new SinRespuesta(error.status);
    return data?.user.id ?? null;
  },
  async entrar(email: string, clave: string) {
    const { data, error } = await conPlazo(PLAZO_AUTH_MS, (signal) => authCliente.signIn.email({ email, password: clave, fetchOptions: { signal } }));
    // 401: mail o clave mal; 400: un mail que ni es mail; 429: el límite de intentos. Lo demás es la conexión.
    if (error) {
      if (error.status === 401 || error.status === 400) return null;
      if (error.status === 429) throw new DemasiadosIntentos();
      throw new SinRespuesta(error.status);
    }
    return data.user.id;
  },
  async salir() {
    const { error } = await conPlazo(PLAZO_AUTH_MS, (signal) => authCliente.signOut({ fetchOptions: { signal } }));
    if (error) throw new SinRespuesta(error.status);
  },
  enviar(comandos: Comando[]) {
    return conPlazo(PLAZO_SERVIDOR_MS, async (signal) => {
      const r = await fetch("/api/comandos", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ comandos }),
        signal,
      });
      anotarReloj(r);
      anotarVersion(r);
      await revisar(r);
      return ((await r.json()) as { resultados: Resultado[] }).resultados;
    });
  },
  traer(desde: Desde | null) {
    const consulta = desde === null ? "" : `?${new URLSearchParams({ desde: String(desde.seq), rol: String(desde.rol), usuario: desde.usuario })}`;
    return conPlazo(PLAZO_SERVIDOR_MS, async (signal) => {
      const r = await fetch(`/api/estado${consulta}`, { cache: "no-store", signal });
      anotarReloj(r);
      anotarVersion(r);
      if (r.status === 204) return null;
      await revisar(r);
      return (await r.json()) as Base;
    });
  },
};
