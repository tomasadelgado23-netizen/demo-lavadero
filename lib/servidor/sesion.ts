import { accesoA } from "./acceso";
import { getAuth } from "./auth";
import { getDb } from "./db";

/** Quién hace el pedido, con la cookie de Better Auth. `null`: sin sesión o sin perfil (401). */
export async function contextoDelPedido(request: Request) {
  const sesion = await getAuth().api.getSession({ headers: request.headers });
  return accesoA(getDb()).contextoDe(sesion);
}
