import { authCliente } from "@/lib/auth-cliente";
import type { Comando } from "@/lib/comandos";
import type { Base, Desde, Resultado } from "./cola";
import { DemasiadosIntentos, FallaDelServidor, LoteRechazado, SinPerfil, SinSesion, type Red } from "./sincronizador";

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
    const { data, error } = await authCliente.getSession();
    // 401: la sesión no va (vencida o borrada): es «Entrar», no la conexión.
    if (error?.status === 401) throw new SinSesion();
    if (error) throw new SinRespuesta(error.status);
    return data?.user.id ?? null;
  },
  async entrar(email: string, clave: string) {
    const { data, error } = await authCliente.signIn.email({ email, password: clave });
    // 401: mail o clave mal; 400: un mail que ni es mail; 429: el límite de intentos. Lo demás es la conexión.
    if (error) {
      if (error.status === 401 || error.status === 400) return null;
      if (error.status === 429) throw new DemasiadosIntentos();
      throw new SinRespuesta(error.status);
    }
    return data.user.id;
  },
  async salir() {
    const { error } = await authCliente.signOut();
    if (error) throw new SinRespuesta(error.status);
  },
  async enviar(comandos: Comando[]) {
    const r = await fetch("/api/comandos", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ comandos }),
    });
    await revisar(r);
    return ((await r.json()) as { resultados: Resultado[] }).resultados;
  },
  async traer(desde: Desde | null) {
    const consulta = desde === null ? "" : `?${new URLSearchParams({ desde: String(desde.seq), rol: String(desde.rol), usuario: desde.usuario })}`;
    const r = await fetch(`/api/estado${consulta}`, { cache: "no-store" });
    if (r.status === 204) return null;
    await revisar(r);
    return (await r.json()) as Base;
  },
};
