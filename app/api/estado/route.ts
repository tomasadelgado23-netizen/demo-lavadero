import { conVersion } from "@/lib/actualizacion/version";
import { atenderEstado } from "@/lib/servidor/comandos";
import { getDb } from "@/lib/servidor/db";
import { contextoDelPedido } from "@/lib/servidor/sesion";

/** El estado que ve cada rol, si cambió desde `?desde=<seq>&rol=<rol>&usuario=<id>` (204 si no y la base es de ese usuario y rol). */
export async function GET(request: Request) {
  const ctx = await contextoDelPedido(request);
  return conVersion(await atenderEstado(getDb(), ctx, new URL(request.url).searchParams));
}
