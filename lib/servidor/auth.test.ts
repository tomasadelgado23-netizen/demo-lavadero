import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { getSchema } from "better-auth/db";
import { getTableColumns, type Table } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { crearBaseDePrueba, type BaseDePrueba } from "@/test/base-de-prueba";
import { opcionesAuth } from "./auth";
import * as esquema from "./esquema";
import { account, session, user, verification } from "./esquema/auth";

/**
 * Better Auth no valida el esquema al arrancar: falla en el primer INSERT, con
 * un usuario real. Este test compara nuestras tablas contra `getSchema` de la
 * versión instalada; si una actualización agrega una columna, falla acá (D3).
 */

const NUESTRAS: Record<string, Table> = { user, session, account, verification };
const esperado = getSchema(opcionesAuth);

describe("esquema de Better Auth contra el de Drizzle", () => {
  it("no hay modelos de Better Auth sin tabla declarada", () => {
    expect(Object.keys(esperado).sort()).toEqual(Object.keys(NUESTRAS).sort());
  });

  for (const [modelo, definicion] of Object.entries(esperado)) {
    it(`"${modelo}" tiene todas las columnas que Better Auth escribe`, () => {
      const tabla = NUESTRAS[modelo];
      expect(tabla, `falta la tabla "${modelo}"`).toBeDefined();
      const nuestras = new Set(Object.keys(getTableColumns(tabla)));
      const faltantes = Object.keys(definicion.fields).filter((c) => !nuestras.has(c));
      expect(faltantes).toEqual([]);
    });
  }
});

describe("alta e inicio de sesión contra las migraciones reales", () => {
  let base: BaseDePrueba;
  let auth: ReturnType<typeof construir>;

  function construir(db: BaseDePrueba["db"]) {
    return betterAuth({
      ...opcionesAuth,
      baseURL: "http://localhost:3000",
      secret: "secreto-solo-para-los-tests-1234567890",
      database: drizzleAdapter(db, { provider: "pg", schema: esquema }),
    });
  }

  beforeAll(async () => {
    base = await crearBaseDePrueba();
    auth = construir(base.db);
  });

  afterAll(async () => {
    await base.cerrar();
  });

  it("crear una cuenta no inicia sesión y después se puede entrar con mail y clave", async () => {
    const credenciales = { email: "encargado@lavadero.test", password: "clave-larga-123" };
    const alta = await auth.api.signUpEmail({
      body: { name: "Encargado", ...credenciales },
      asResponse: true,
    });
    expect(alta.status).toBe(200);
    expect(alta.headers.getSetCookie()).toEqual([]);

    const entrada = await auth.api.signInEmail({ body: credenciales });
    expect(entrada.token).toBeTruthy();
    expect(entrada.user.email).toBe(credenciales.email);
  });
});
