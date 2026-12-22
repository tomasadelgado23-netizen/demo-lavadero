import { SIN_PERFIL, accesoA, type Contexto, type SinPerfil } from "./acceso";
import { getAuth } from "./auth";
import { getDb } from "./db";

/** Quién hace el pedido, con la cookie de Better Auth. `null`: sin sesión (401); `SIN_PERFIL`: con sesión pero sin perfil (403). */
export async function contextoDelPedido(request: Request): Promise<Contexto | SinPerfil | null> {
  const sesion = await getAuth().api.getSession({ headers: request.headers });
  if (!sesion) return null;
  return (await accesoA(getDb()).contextoDe(sesion)) ?? SIN_PERFIL;
}
