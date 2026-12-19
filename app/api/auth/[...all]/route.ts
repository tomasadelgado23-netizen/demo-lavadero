import { toNextJsHandler } from "better-auth/next-js";

import { getAuth } from "@/lib/servidor/auth";

/**
 * Todos los endpoints de Better Auth (entrar, salir, sesión) cuelgan de acá.
 * El handler se arma dentro de cada request y no al importar (D3): `next build`
 * importa este archivo y no tiene DATABASE_URL.
 */
export async function GET(request: Request) {
  return toNextJsHandler(getAuth()).GET(request);
}

export async function POST(request: Request) {
  return toNextJsHandler(getAuth()).POST(request);
}
