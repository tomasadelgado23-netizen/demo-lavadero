import { getDb } from "@/lib/servidor/db";
import { contextoDelPedido } from "@/lib/servidor/sesion";
import { atenderUsuarios } from "@/lib/servidor/usuarios";

/** Cambiar el rol: `{ rol }` («dueno», «desarrollador», 1 o 2). */
export async function PATCH(request: Request, { params }: RouteContext<"/api/usuarios/[id]">) {
  const ctx = await contextoDelPedido(request);
  const cuerpo = await request.json().catch(() => null);
  return atenderUsuarios(getDb(), ctx, { accion: "rol", id: (await params).id, cuerpo });
}

/** Dar de baja: sin perfil, sin sesiones y sin clave. */
export async function DELETE(request: Request, { params }: RouteContext<"/api/usuarios/[id]">) {
  const ctx = await contextoDelPedido(request);
  return atenderUsuarios(getDb(), ctx, { accion: "baja", id: (await params).id });
}
