import { betterAuth, type BetterAuthOptions } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";

import type { Base } from "./acceso";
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
    // Nadie se registra desde afuera: las cuentas las crea `crearUsuario` (S3, L6).
    disableSignUp: true,
    // Las cuentas las da de alta el sistema (T4), no la persona que entra:
    // crear una cuenta nunca deja iniciada la sesión de quien la creó.
    autoSignIn: false,
  },
  // El equipo del local se usa todos los días: la sesión se renueva sola con el uso
  // (una vez por día) y solo vuelve a pedir clave tras 30 días sin abrir la app.
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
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
 * Dónde vive la app (L6). `BETTER_AUTH_URL` es la dirección de producción; en
 * Vercel también se confía en la URL exacta del deploy y de su rama (las de
 * los previews), y no en todo `*.vercel.app`, que es de cualquiera. En local,
 * sin variables, Better Auth deduce la base del pedido.
 */
export function direccionesDeAuth(env: Record<string, string | undefined>) {
  const deVercel = [env.VERCEL_URL, env.VERCEL_BRANCH_URL].filter((h): h is string => Boolean(h)).map((h) => `https://${h}`);
  const baseURL = env.BETTER_AUTH_URL || undefined;
  return { baseURL, trustedOrigins: [...(baseURL ? [baseURL] : []), ...deVercel] };
}

/** Better Auth sobre esa base: la de Neon (`getAuth`), una transacción (`crearUsuario`) o PGlite en los tests. */
export function armarAuth(db: Base) {
  return betterAuth({
    ...opcionesAuth,
    ...direccionesDeAuth(process.env),
    database: drizzleAdapter(db, { provider: "pg", schema: esquema }),
  });
}

/**
 * Instancia de Better Auth, armada en el primer uso y no al importar (D3):
 * `next build` importa la ruta de auth y no tiene DATABASE_URL.
 */
let instancia: ReturnType<typeof armarAuth> | undefined;

export function getAuth() {
  instancia ??= armarAuth(getDb());
  return instancia;
}

export type Sesion = ReturnType<typeof armarAuth>["$Infer"]["Session"];
