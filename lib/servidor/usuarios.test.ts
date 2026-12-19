import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { crearBaseDePrueba, type BaseDePrueba } from "@/test/base-de-prueba";
import { sinEntornoDeAuth } from "@/test/entorno-de-auth";
import { accesoA } from "./acceso";
import { armarAuth } from "./auth";
import { account, perfiles, user } from "./esquema";
import { crearUsuario, UsuarioInvalido } from "./usuarios";

/**
 * Las cuentas las crea el sistema (S3, L6): el usuario y su clave con la API
 * de Better Auth instalada, y el perfil con el rol, juntos.
 */

sinEntornoDeAuth();

let base: BaseDePrueba;
let auth: ReturnType<typeof armarAuth>;

beforeAll(async () => {
  base = await crearBaseDePrueba();
  auth = armarAuth(base.db);
});

afterAll(async () => {
  await base.cerrar();
});

describe("crearUsuario", () => {
  it("el encargado creado entra con su clave y queda con su local", async () => {
    const creado = await crearUsuario(base.db, { nombre: "Encargado Uno", email: "Uno@Lavadero.test", clave: "clave-larga-123", rol: 1 });
    expect(creado).toEqual({ id: expect.any(String), email: "uno@lavadero.test", rol: 1 });

    const entrada = await auth.api.signInEmail({ body: { email: "uno@lavadero.test", password: "clave-larga-123" } });
    expect(entrada.user.id).toBe(creado.id);
    expect(entrada.user.name).toBe("Encargado Uno");

    const [perfil] = await base.db.select().from(perfiles).where(eq(perfiles.usuarioId, creado.id));
    expect(perfil).toEqual({ usuarioId: creado.id, rol: "encargado", local: 1 });
    // El servidor lo ve como encargado del local 1.
    expect((await accesoA(base.db).contextoDe({ user: { id: creado.id } }))?.rol).toBe(1);
  });

  it("el dueño queda sin local, con rol de dueño", async () => {
    const creado = await crearUsuario(base.db, { nombre: "Dueño", email: "dueno@lavadero.test", clave: "otra-clave-456", rol: "dueno" });
    const [perfil] = await base.db.select().from(perfiles).where(eq(perfiles.usuarioId, creado.id));
    expect(perfil).toEqual({ usuarioId: creado.id, rol: "dueno", local: null });
    expect((await accesoA(base.db).contextoDe({ user: { id: creado.id } }))?.rol).toBe("dueno");
  });

  it("con otra clave no entra", async () => {
    await crearUsuario(base.db, { nombre: "Dos", email: "dos@lavadero.test", clave: "clave-larga-123", rol: 2 });
    await expect(auth.api.signInEmail({ body: { email: "dos@lavadero.test", password: "no-es-esta-999" } })).rejects.toMatchObject({
      body: { code: "INVALID_EMAIL_OR_PASSWORD" },
    });
  });

  it("la clave se guarda con el hash de Better Auth, nunca en texto", async () => {
    const creado = await crearUsuario(base.db, { nombre: "Tres", email: "tres@lavadero.test", clave: "clave-larga-123", rol: 2 });
    const [cuenta] = await base.db.select().from(account).where(eq(account.userId, creado.id));
    expect(cuenta.providerId).toBe("credential");
    expect(cuenta.password).not.toContain("clave-larga-123");
    const ctx = await auth.$context;
    expect(await ctx.password.verify({ hash: cuenta.password!, password: "clave-larga-123" })).toBe(true);
  });

  it("un mail repetido (sin importar mayúsculas) se rechaza y no crea nada", async () => {
    const antes = (await base.db.select().from(user)).length;
    await expect(
      crearUsuario(base.db, { nombre: "Otro", email: "UNO@lavadero.test", clave: "clave-larga-123", rol: 2 }),
    ).rejects.toThrow(new UsuarioInvalido("Ya hay una cuenta con el mail uno@lavadero.test."));
    expect((await base.db.select().from(user)).length).toBe(antes);
  });

  it("datos inválidos se rechazan antes de crear nada", async () => {
    const antes = (await base.db.select().from(user)).length;
    const valido = { nombre: "Cuatro", email: "cuatro@lavadero.test", clave: "clave-larga-123", rol: 1 as const };
    await expect(crearUsuario(base.db, { ...valido, nombre: "  " })).rejects.toThrow(new UsuarioInvalido("Falta el nombre."));
    await expect(crearUsuario(base.db, { ...valido, email: "sin-arroba" })).rejects.toThrow(new UsuarioInvalido("El mail no es válido."));
    await expect(crearUsuario(base.db, { ...valido, clave: "corta" })).rejects.toThrow(new UsuarioInvalido("La clave tiene que tener al menos 8 caracteres."));
    await expect(crearUsuario(base.db, { ...valido, rol: 3 as never })).rejects.toThrow(new UsuarioInvalido("El rol es «dueno», 1 o 2."));
    expect((await base.db.select().from(user)).length).toBe(antes);
  });
});
