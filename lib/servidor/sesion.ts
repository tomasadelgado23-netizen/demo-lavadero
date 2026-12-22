import { SIN_PERFIL, accesoA, type Base, type Contexto, type SinPerfil } from "./acceso";
import { getAuth, type armarAuth } from "./auth";
import { getDb } from "./db";

/** Quién hace el pedido, con la cookie de Better Auth. `null`: sin sesión (401); `SIN_PERFIL`: con sesión pero sin perfil (403). */
export async function contextoDelPedido(request: Request): Promise<Contexto | SinPerfil | null> {
  return contextoConSesion(getAuth(), getDb(), request.headers);
}

/** Lo mismo, con la instancia de Better Auth y la base que se le pasen (en los tests, PGlite). */
export async function contextoConSesion(auth: ReturnType<typeof armarAuth>, db: Base, headers: Headers): Promise<Contexto | SinPerfil | null> {
  const sesion = await auth.api.getSession({ headers });
  if (!sesion) return null;
  return (await accesoA(db).contextoDe(sesion)) ?? SIN_PERFIL;
}
