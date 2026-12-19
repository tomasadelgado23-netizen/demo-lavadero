import { getSchema } from "better-auth/db";
import { getTableColumns, type Table } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { crearBaseDePrueba, type BaseDePrueba } from "@/test/base-de-prueba";
import { sinEntornoDeAuth } from "@/test/entorno-de-auth";
import { armarAuth, direccionesDeAuth, opcionesAuth } from "./auth";
import { account, session, user, verification } from "./esquema/auth";

/**
 * Better Auth no valida el esquema al arrancar: falla en el primer INSERT, con
 * un usuario real. Este test compara nuestras tablas contra `getSchema` de la
 * versión instalada; si una actualización agrega una columna, falla acá (D3).
 */

sinEntornoDeAuth();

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

describe("registro público cerrado (S3, L6)", () => {
  let base: BaseDePrueba;

  beforeAll(async () => {
    base = await crearBaseDePrueba();
  });

  afterAll(async () => {
    await base.cerrar();
  });

  it("POST /api/auth/sign-up/email se rechaza y no crea ninguna cuenta", async () => {
    const auth = armarAuth(base.db);
    const respuesta = await auth.handler(
      new Request("http://localhost:3000/api/auth/sign-up/email", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ name: "Intruso", email: "intruso@lavadero.test", password: "clave-larga-123" }),
      }),
    );
    expect(respuesta.status).toBe(400);
    expect(await respuesta.json()).toMatchObject({ code: "EMAIL_PASSWORD_SIGN_UP_DISABLED" });
    expect(await base.db.select().from(user)).toEqual([]);
  });
});

describe("direcciones de la app (L6)", () => {
  it("la base es BETTER_AUTH_URL y se confía en ella y en la URL del deploy de Vercel", () => {
    expect(
      direccionesDeAuth({
        BETTER_AUTH_URL: "https://lavadero.example",
        VERCEL_URL: "lavaderosi-abc123-tomas.vercel.app",
        VERCEL_BRANCH_URL: "lavaderosi-git-rama-tomas.vercel.app",
      }),
    ).toEqual({
      baseURL: "https://lavadero.example",
      trustedOrigins: [
        "https://lavadero.example",
        "https://lavaderosi-abc123-tomas.vercel.app",
        "https://lavaderosi-git-rama-tomas.vercel.app",
      ],
    });
  });

  it("en local, sin variables, Better Auth deduce la base del pedido y no se agrega ningún origen", () => {
    expect(direccionesDeAuth({})).toEqual({ baseURL: undefined, trustedOrigins: [] });
  });
});
