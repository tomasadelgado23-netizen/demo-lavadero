import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { crearBaseDePrueba, type BaseDePrueba } from "@/test/base-de-prueba";
import { sinEntornoDeAuth } from "@/test/entorno-de-auth";
import { armarAuth } from "./auth";
import { session } from "./esquema";
import { crearUsuario } from "./usuarios";

/**
 * El equipo del local se prende y se usa todos los días: la sesión no pide
 * clave de nuevo salvo que pasen 30 días sin abrir la app.
 */

sinEntornoDeAuth();

const DIA = 24 * 60 * 60 * 1000;
let base: BaseDePrueba;

beforeAll(async () => {
  base = await crearBaseDePrueba();
});

afterAll(async () => {
  await base.cerrar();
});

describe("sesión del equipo del local", () => {
  it("al entrar, la sesión dura 30 días", async () => {
    await crearUsuario(base.db, { nombre: "Marcos", email: "marcos@lavadero.test", clave: "clave-larga-123", rol: 1 });
    const antes = Date.now();
    const entrada = await armarAuth(base.db).api.signInEmail({ body: { email: "marcos@lavadero.test", password: "clave-larga-123" } });
    const [fila] = await base.db.select().from(session).where(eq(session.token, entrada.token));
    const dura = fila.expiresAt.getTime() - antes;
    expect(dura).toBeGreaterThan(29.9 * DIA);
    expect(dura).toBeLessThanOrEqual(30 * DIA + 60_000);
  });
});
