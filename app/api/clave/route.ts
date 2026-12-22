import { getAuth } from "@/lib/servidor/auth";
import { atenderCambioDeClave } from "@/lib/servidor/usuarios";

/** «Cambiar mi clave», para cualquiera con sesión: `{ actual, nueva, repetida }`. */
export async function POST(request: Request) {
  const cuerpo = await request.json().catch(() => null);
  return atenderCambioDeClave(getAuth(), request.headers, cuerpo);
}
