import { afterAll, beforeAll, vi } from "vitest";

/**
 * Better Auth y `direccionesDeAuth` leen la dirección de la app del entorno. En
 * los tests se fijan vacías (como en local, sin variables): lo que tenga la
 * terminal o la CI no cambia el resultado. Llamar al principio del archivo,
 * antes de los `beforeAll` que arman Better Auth.
 */
const VARIABLES = ["BETTER_AUTH_URL", "BETTER_AUTH_TRUSTED_ORIGINS", "VERCEL_URL", "VERCEL_BRANCH_URL"];

export function sinEntornoDeAuth() {
  beforeAll(() => {
    for (const v of VARIABLES) vi.stubEnv(v, undefined);
  });
  afterAll(() => {
    vi.unstubAllEnvs();
  });
}
