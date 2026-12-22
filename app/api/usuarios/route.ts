import { getDb } from "@/lib/servidor/db";
import { contextoDelPedido } from "@/lib/servidor/sesion";
import { atenderUsuarios } from "@/lib/servidor/usuarios";

/**
 * Los usuarios, para el dueño (onboarding S1). La lógica está en
 * `lib/servidor/usuarios.ts`; la base se arma recién acá (D3).
 */
export async function GET(request: Request) {
  return atenderUsuarios(getDb(), await contextoDelPedido(request), { accion: "listar" });
}

/** Alta: `{ nombre, email, rol }`. Devuelve el usuario y su clave temporal, una sola vez. */
export async function POST(request: Request) {
  const ctx = await contextoDelPedido(request);
  const cuerpo = await request.json().catch(() => null);
  return atenderUsuarios(getDb(), ctx, { accion: "alta", cuerpo });
}
