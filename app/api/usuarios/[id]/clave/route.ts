import { getDb } from "@/lib/servidor/db";
import { contextoDelPedido } from "@/lib/servidor/sesion";
import { atenderUsuarios } from "@/lib/servidor/usuarios";

/** Restablecer la clave: devuelve una temporal, una sola vez, y cierra las sesiones de ese usuario. */
export async function POST(request: Request, { params }: RouteContext<"/api/usuarios/[id]/clave">) {
  const ctx = await contextoDelPedido(request);
  return atenderUsuarios(getDb(), ctx, { accion: "clave", id: (await params).id });
}
