import { betterAuth, type BetterAuthOptions } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";

import { getDb } from "./db";
import * as esquema from "./esquema";

/**
 * Configuración de Better Auth SIN la base (D3).
 *
 * De estas opciones sale la lista de tablas y columnas que Better Auth espera
 * encontrar. `auth.test.ts` la compara contra el esquema de Drizzle con
 * `getSchema`; si estuviera pegada a `getDb()`, ese test no podría correr sin
 * credenciales.
 */
export const opcionesAuth = {
  appName: "Lavadero",
  emailAndPassword: {
    enabled: true,
    // Las cuentas las da de alta el sistema (T4), no la persona que entra:
    // crear una cuenta nunca deja iniciada la sesión de quien la creó.
    autoSignIn: false,
  },
  advanced: {
    // En producción la cookie de sesión viaja solo por HTTPS.
    useSecureCookies: process.env.NODE_ENV === "production",
  },
  // Deja que las Server Actions escriban la cookie de sesión. Va último: es un
  // hook `after` que tiene que ver lo que devolvieron los plugins anteriores.
  plugins: [nextCookies()],
} satisfies BetterAuthOptions;

/**
 * Instancia de Better Auth, armada en el primer uso y no al importar (D3):
 * `next build` importa la ruta de auth y no tiene DATABASE_URL.
 */
let instancia: ReturnType<typeof construir> | undefined;

function construir() {
  return betterAuth({
    ...opcionesAuth,
    database: drizzleAdapter(getDb(), { provider: "pg", schema: esquema }),
  });
}

export function getAuth() {
  instancia ??= construir();
  return instancia;
}

export type Sesion = ReturnType<typeof construir>["$Infer"]["Session"];
