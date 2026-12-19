import { authCliente } from "@/lib/auth-cliente";
import type { Comando } from "@/lib/comandos";
import type { Base, Resultado } from "./cola";
import { LoteRechazado, SinSesion, type Red } from "./sincronizador";

/** Un error que no es de la red ni de la sesión: se reintenta en la vuelta siguiente. */
function revisar(r: Response) {
  if (r.status === 401) throw new SinSesion();
  if (r.status === 400 || r.status === 403) throw new LoteRechazado("El servidor no aceptó estos cambios.");
  if (!r.ok) throw new Error(`El servidor contestó ${r.status}.`);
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
    if (error) throw new SinRespuesta(error.status);
    return data?.user.id ?? null;
  },
  async entrar(email: string, clave: string) {
    const { data, error } = await authCliente.signIn.email({ email, password: clave });
    // 401: mail o clave mal; 400: un mail que ni es mail. Lo demás es la conexión.
    if (error) {
      if (error.status === 401 || error.status === 400) return null;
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
    revisar(r);
    return ((await r.json()) as { resultados: Resultado[] }).resultados;
  },
  async traer(desde: number | null) {
    const r = await fetch(desde === null ? "/api/estado" : `/api/estado?desde=${desde}`, { cache: "no-store" });
    if (r.status === 204) return null;
    revisar(r);
    return (await r.json()) as Base;
  },
};
