import { conVersion } from "@/lib/actualizacion/version";
import { atenderComandos } from "@/lib/servidor/comandos";
import { getDb } from "@/lib/servidor/db";
import { contextoDelPedido } from "@/lib/servidor/sesion";

/**
 * Los equipos mandan acá sus comandos, en lotes y en orden (S1, S4). La lógica
 * está en `lib/servidor/comandos.ts`; la base se arma recién acá (D3).
 */
export async function POST(request: Request) {
  const ctx = await contextoDelPedido(request);
  const cuerpo = await request.json().catch(() => null);
  return conVersion(await atenderComandos(getDb(), ctx, cuerpo));
}
