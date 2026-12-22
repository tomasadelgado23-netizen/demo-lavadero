import { createAuthClient } from "better-auth/client";

/**
 * Better Auth desde el navegador (S3): entrar, salir y quién tiene la sesión.
 * Habla con `/api/auth` del mismo sitio, así que no necesita la dirección.
 */
export const authCliente = createAuthClient();
