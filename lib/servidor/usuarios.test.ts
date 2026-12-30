import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AjustesUsuarios } from "@/components/AjustesUsuarios";
import { crearBaseDePrueba, crearUsuarioDePrueba, type BaseDePrueba } from "@/test/base-de-prueba";
import { sinEntornoDeAuth } from "@/test/entorno-de-auth";
import { SIN_PERFIL, accesoA, type Base, type Contexto } from "./acceso";
import { estadoInicial } from "./comandos";
import { armarAuth } from "./auth";
import * as esquema from "./esquema";
import { account, acciones, perfiles, user } from "./esquema";
import { contextoConSesion } from "./sesion";
import { atenderCambioDeClave, atenderUsuarios, crearUsuario, UsuarioInvalido, type PedidoUsuarios } from "./usuarios";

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
    await expect(crearUsuario(base.db, { ...valido, rol: 3 as never })).rejects.toThrow(new UsuarioInvalido("El rol es «dueno», «desarrollador», 1 o 2."));
    expect((await base.db.select().from(user)).length).toBe(antes);
  });
});

/**
 * Los usuarios desde la app (onboarding S1): el dueño da de alta, cambia el
 * rol, restablece la clave y da de baja; cada uno cambia su propia clave. Se
 * prueba por la lógica de las rutas (`atender…`), con sesiones de verdad de
 * Better Auth sobre su propia base: acá importa cuántos dueños hay.
 */
describe("usuarios desde la app", () => {
  let b: BaseDePrueba;
  let a: ReturnType<typeof armarAuth>;

  /** Entra con mail y clave: los headers con la cookie de la sesión, como los manda el navegador. */
  const entrar = async (email: string, password: string) => {
    const r = await a.api.signInEmail({ body: { email, password }, returnHeaders: true });
    const cookie = r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
    return new Headers({ cookie });
  };
  const sigueAdentro = async (h: Headers) => (await a.api.getSession({ headers: h })) !== null;
  const ctx = (h: Headers | null) => contextoConSesion(a, b.db, h ?? new Headers());
  const pedir = async (h: Headers | null, pedido: PedidoUsuarios) => atenderUsuarios(b.db, await ctx(h), pedido);
  const json = async (r: Response) => (await r.json()) as Record<string, unknown>;
  const perfilDe = async (id: string) => (await b.db.select().from(perfiles).where(eq(perfiles.usuarioId, id)))[0] ?? null;
  const noEntra = (email: string, password: string) =>
    expect(a.api.signInEmail({ body: { email, password } })).rejects.toMatchObject({ body: { code: "INVALID_EMAIL_OR_PASSWORD" } });

  let jefe: Headers;
  let jefeId: string;
  let enc: Headers;
  let encId: string;

  beforeAll(async () => {
    b = await crearBaseDePrueba();
    a = armarAuth(b.db);
    jefeId = (await crearUsuario(b.db, { nombre: "Jefe", email: "jefe@lavadero.test", clave: "clave-del-jefe", rol: "dueno" })).id;
    encId = (await crearUsuario(b.db, { nombre: "Marcos", email: "marcos@lavadero.test", clave: "clave-de-marcos", rol: 1 })).id;
    jefe = await entrar("jefe@lavadero.test", "clave-del-jefe");
    enc = await entrar("marcos@lavadero.test", "clave-de-marcos");
  });

  afterAll(async () => {
    await b.cerrar();
  });

  describe("solo el dueño", () => {
    const pedidos: PedidoUsuarios[] = [
      { accion: "listar" },
      { accion: "alta", cuerpo: { nombre: "X", email: "x@lavadero.test", rol: 2 } },
      { accion: "rol", id: "cualquiera", cuerpo: { rol: 2 } },
      { accion: "clave", id: "cualquiera" },
      { accion: "baja", id: "cualquiera" },
    ];

    it("sin sesión: 401 «Hay que entrar.» y no cambia nada", async () => {
      const antes = (await b.db.select().from(user)).length;
      for (const p of pedidos) {
        const r = await pedir(null, p);
        expect(r.status).toBe(401);
        expect(await json(r)).toEqual({ error: "Hay que entrar." });
      }
      expect((await b.db.select().from(user)).length).toBe(antes);
    });

    it("un encargado o alguien sin perfil: 403 y no cambia nada", async () => {
      await crearUsuarioDePrueba(b.db, "sinperfil@lavadero.test");
      const antes = (await b.db.select().from(user)).length;
      for (const p of pedidos) {
        const r = await pedir(enc, p);
        expect(r.status).toBe(403);
        expect(await json(r)).toEqual({ error: "Solo el dueño maneja los usuarios." });
        expect((await atenderUsuarios(b.db, SIN_PERFIL, p)).status).toBe(403);
      }
      expect((await b.db.select().from(user)).length).toBe(antes);
      expect(await perfilDe(encId)).toEqual({ usuarioId: encId, rol: "encargado", local: 1 });
    });
  });

  it("la lista trae nombre, mail, rol y alta de los que tienen acceso, nunca claves ni sesiones", async () => {
    const r = await pedir(jefe, { accion: "listar" });
    expect(r.status).toBe(200);
    const cuerpo = await json(r);
    expect(cuerpo.yo).toBe(jefeId);
    const usuarios = cuerpo.usuarios as Record<string, unknown>[];
    expect(usuarios).toContainEqual({ id: jefeId, nombre: "Jefe", email: "jefe@lavadero.test", rol: "dueno", alta: expect.any(String) });
    expect(usuarios).toContainEqual({ id: encId, nombre: "Marcos", email: "marcos@lavadero.test", rol: 1, alta: expect.any(String) });
    // El que no tiene perfil no tiene acceso: no aparece.
    expect(usuarios.map((u) => u.email)).not.toContain("sinperfil@lavadero.test");
    for (const u of usuarios) expect(Object.keys(u).sort()).toEqual(["alta", "email", "id", "nombre", "rol"]);
    expect(JSON.stringify(cuerpo)).not.toMatch(/password|token|session|hash/i);
  });

  it("alta: crea el usuario con una clave temporal que se devuelve una vez y sirve para entrar", async () => {
    const r = await pedir(jefe, { accion: "alta", cuerpo: { nombre: " Ana ", email: "Ana@Lavadero.test", rol: 2 } });
    expect(r.status).toBe(201);
    const { usuario, clave } = (await json(r)) as { usuario: { id: string }; clave: string };
    expect(usuario).toEqual({ id: expect.any(String), nombre: "Ana", email: "ana@lavadero.test", rol: 2, alta: expect.any(String) });
    expect(clave.length).toBeGreaterThanOrEqual(12);
    const ana = await entrar("ana@lavadero.test", clave);
    expect((await ctx(ana))).toMatchObject({ usuarioId: usuario.id, rol: 2 });
    // La clave no se puede volver a leer: la lista no la trae.
    expect(JSON.stringify(await json(await pedir(jefe, { accion: "listar" })))).not.toContain(clave);
    // Dos altas, dos claves distintas.
    const otra = (await json(await pedir(jefe, { accion: "alta", cuerpo: { nombre: "Beto", email: "beto@lavadero.test", rol: 1 } }))) as { clave: string };
    expect(otra.clave).not.toBe(clave);
  });

  it("alta con datos inválidos o un mail que ya tiene acceso: 400 con el motivo y no crea nada", async () => {
    const antes = (await b.db.select().from(user)).length;
    const casos: [unknown, string][] = [
      [{ nombre: "", email: "z@lavadero.test", rol: 1 }, "Falta el nombre."],
      [{ nombre: "Z", email: "sin-arroba", rol: 1 }, "El mail no es válido."],
      [{ nombre: "Z", email: "z@lavadero.test", rol: 3 }, "El rol es «dueno», «desarrollador», 1 o 2."],
      [null, "Falta el nombre."],
      [{ nombre: "Otro", email: "MARCOS@lavadero.test", rol: 2 }, "Ya hay una cuenta con el mail marcos@lavadero.test."],
      [{ nombre: "Sistema", email: "sistema@lavadero.invalid", rol: "dueno" }, "Ya hay una cuenta con el mail sistema@lavadero.invalid."],
    ];
    await accesoA(b.db).contextoDelSistema();
    const conSistema = antes + 1;
    for (const [cuerpo, motivo] of casos) {
      const r = await pedir(jefe, { accion: "alta", cuerpo });
      expect(r.status).toBe(400);
      expect(await json(r)).toEqual({ error: motivo });
    }
    expect((await b.db.select().from(user)).length).toBe(conSistema);
    expect(await perfilDe("sistema")).toBeNull();
  });

  it("cambiar rol: el encargado pasa a otro local o a dueño", async () => {
    const r = await pedir(jefe, { accion: "rol", id: encId, cuerpo: { rol: 2 } });
    expect(r.status).toBe(200);
    expect((await json(r)).usuario).toMatchObject({ id: encId, rol: 2 });
    expect(await ctx(enc)).toMatchObject({ rol: 2 });
    await pedir(jefe, { accion: "rol", id: encId, cuerpo: { rol: "dueno" } });
    expect(await perfilDe(encId)).toEqual({ usuarioId: encId, rol: "dueno", local: null });
    await pedir(jefe, { accion: "rol", id: encId, cuerpo: { rol: 1 } });
    expect(await perfilDe(encId)).toEqual({ usuarioId: encId, rol: "encargado", local: 1 });
  });

  it("cambiar rol: rol inválido o usuario sin acceso no cambian nada", async () => {
    let r = await pedir(jefe, { accion: "rol", id: encId, cuerpo: { rol: 7 } });
    expect(r.status).toBe(400);
    expect(await json(r)).toEqual({ error: "El rol es «dueno», «desarrollador», 1 o 2." });
    r = await pedir(jefe, { accion: "rol", id: "usr_sinperfil@lavadero.test", cuerpo: { rol: 1 } });
    expect(r.status).toBe(404);
    expect(await json(r)).toEqual({ error: "Ese usuario no existe o ya no tiene acceso." });
    expect(await perfilDe(encId)).toEqual({ usuarioId: encId, rol: "encargado", local: 1 });
    expect(await perfilDe("usr_sinperfil@lavadero.test")).toBeNull();
  });

  it("el dueño no se puede sacar el rol de dueño ni darse de baja", async () => {
    let r = await pedir(jefe, { accion: "rol", id: jefeId, cuerpo: { rol: 1 } });
    expect(r.status).toBe(400);
    expect(await json(r)).toEqual({ error: "No podés sacarte el rol de dueño." });
    r = await pedir(jefe, { accion: "baja", id: jefeId });
    expect(r.status).toBe(400);
    expect(await json(r)).toEqual({ error: "No podés darte de baja a vos mismo." });
    expect(await perfilDe(jefeId)).toEqual({ usuarioId: jefeId, rol: "dueno", local: null });
    expect(await sigueAdentro(jefe)).toBe(true);
    // Ponerse «dueño» siendo dueño no cambia nada y se acepta.
    expect((await pedir(jefe, { accion: "rol", id: jefeId, cuerpo: { rol: "dueno" } })).status).toBe(200);
  });

  it("restablecer clave: la temporal entra, la vieja ya no, y se cierran sus sesiones", async () => {
    const otraSesion = await entrar("marcos@lavadero.test", "clave-de-marcos");
    const r = await pedir(jefe, { accion: "clave", id: encId });
    expect(r.status).toBe(200);
    const { clave } = (await json(r)) as { clave: string };
    expect(await sigueAdentro(enc)).toBe(false);
    expect(await sigueAdentro(otraSesion)).toBe(false);
    await noEntra("marcos@lavadero.test", "clave-de-marcos");
    enc = await entrar("marcos@lavadero.test", clave);
    expect(await ctx(enc)).toMatchObject({ usuarioId: encId, rol: 1 });
    // El dueño sigue adentro.
    expect(await sigueAdentro(jefe)).toBe(true);
  });

  it("restablecer clave de alguien sin acceso: 404", async () => {
    const r = await pedir(jefe, { accion: "clave", id: "usr_sinperfil@lavadero.test" });
    expect(r.status).toBe(404);
    expect(await json(r)).toEqual({ error: "Ese usuario no existe o ya no tiene acceso." });
  });

  it("baja: cierra sus sesiones, no entra más y deja de estar en la lista; sus acciones quedan", async () => {
    const alta = (await json(await pedir(jefe, { accion: "alta", cuerpo: { nombre: "Ceci", email: "ceci@lavadero.test", rol: 1 } }))) as {
      usuario: { id: string };
      clave: string;
    };
    const ceciId = alta.usuario.id;
    const ceci = await entrar("ceci@lavadero.test", alta.clave);
    const acceso = accesoA(b.db);
    await acceso.guardarAccion((await ctx(ceci)) as Contexto, { id: "accion-de-ceci", tipo: "cargarAuto", datos: {}, hora: new Date(), local: 1 });

    const r = await pedir(jefe, { accion: "baja", id: ceciId });
    expect(r.status).toBe(204);
    expect(await sigueAdentro(ceci)).toBe(false);
    await noEntra("ceci@lavadero.test", alta.clave);
    expect(await perfilDe(ceciId)).toBeNull();
    const lista = (await json(await pedir(jefe, { accion: "listar" }))).usuarios as { email: string }[];
    expect(lista.map((u) => u.email)).not.toContain("ceci@lavadero.test");
    // El historial sigue apuntando a su usuario.
    expect((await b.db.select().from(acciones).where(eq(acciones.id, "accion-de-ceci")))[0]?.usuarioId).toBe(ceciId);
    // Dar de baja dos veces: ya no tiene acceso.
    expect((await pedir(jefe, { accion: "baja", id: ceciId })).status).toBe(404);

    // Alta con el mismo mail: vuelve el mismo usuario, con clave nueva y el rol que se elija.
    const vuelta = await pedir(jefe, { accion: "alta", cuerpo: { nombre: "Cecilia", email: "ceci@lavadero.test", rol: 2 } });
    expect(vuelta.status).toBe(201);
    const { usuario, clave } = (await json(vuelta)) as { usuario: { id: string; nombre: string; rol: unknown }; clave: string };
    expect(usuario).toMatchObject({ id: ceciId, nombre: "Cecilia", rol: 2 });
    await noEntra("ceci@lavadero.test", alta.clave);
    expect(await ctx(await entrar("ceci@lavadero.test", clave))).toMatchObject({ usuarioId: ceciId, rol: 2 });
  });

  it("nunca queda el negocio sin dueño: dos dueños que se dan de baja o se bajan de rol a la vez, pasa uno solo", async () => {
    for (const accion of ["baja", "rol"] as const) {
      const n = accion === "baja" ? "1" : "2";
      const ids = await Promise.all(
        ["a", "b"].map(async (x) => (await crearUsuario(b.db, { nombre: x, email: `${x}${n}@duenos.test`, clave: "clave-larga-123", rol: "dueno" })).id),
      );
      // Los otros dueños dejan de serlo, así quedan solo estos dos.
      for (const fila of await b.db.select().from(perfiles).where(eq(perfiles.rol, "dueno"))) {
        if (!ids.includes(fila.usuarioId)) await b.db.update(perfiles).set({ rol: "encargado", local: 1 }).where(eq(perfiles.usuarioId, fila.usuarioId));
      }
      const [h1, h2] = await Promise.all([entrar(`a${n}@duenos.test`, "clave-larga-123"), entrar(`b${n}@duenos.test`, "clave-larga-123")]);
      const [c1, c2] = await Promise.all([ctx(h1), ctx(h2)]);
      const pedido = (id: string): PedidoUsuarios => (accion === "baja" ? { accion, id } : { accion, id, cuerpo: { rol: 1 } });
      const respuestas = await Promise.all([atenderUsuarios(b.db, c1, pedido(ids[1])), atenderUsuarios(b.db, c2, pedido(ids[0]))]);
      const estados = respuestas.map((r) => r.status).sort();
      // El segundo, cuando le toca el turno, ya no es dueño: se rechaza adentro del candado.
      expect(estados).toEqual(accion === "baja" ? [204, 403] : [200, 403]);
      const rechazo = respuestas.find((r) => r.status === 403)!;
      expect(await json(rechazo)).toEqual({ error: "Solo el dueño maneja los usuarios." });
      expect((await b.db.select().from(perfiles).where(eq(perfiles.rol, "dueno"))).length).toBe(1);
    }
  });

  it("un dueño al que le sacaron el rol mientras tanto: su pedido pendiente se rechaza (403) y no cambia nada", async () => {
    const [aId, bId] = await Promise.all(
      ["a", "b"].map(async (x) => (await crearUsuario(b.db, { nombre: x, email: `${x}3@duenos.test`, clave: "clave-larga-123", rol: "dueno" })).id),
    );
    const hA = await entrar("a3@duenos.test", "clave-larga-123");
    const hB = await entrar("b3@duenos.test", "clave-larga-123");
    // El contexto de A se armó cuando todavía era dueño; antes de que su pedido llegue al candado, B lo baja de rol.
    const viejo = await ctx(hA);
    expect(viejo).toMatchObject({ usuarioId: aId, rol: "dueno" });
    expect((await pedir(hB, { accion: "rol", id: aId, cuerpo: { rol: 1 } })).status).toBe(200);

    const usuariosAntes = (await b.db.select().from(user)).length;
    const pendientes: PedidoUsuarios[] = [
      { accion: "clave", id: bId },
      { accion: "rol", id: bId, cuerpo: { rol: 1 } },
      { accion: "baja", id: bId },
      { accion: "alta", cuerpo: { nombre: "Colado", email: "colado@duenos.test", rol: "dueno" } },
    ];
    for (const p of pendientes) {
      const r = await atenderUsuarios(b.db, viejo, p);
      expect(r.status).toBe(403);
      expect(await json(r)).toEqual({ error: "Solo el dueño maneja los usuarios." });
    }
    expect(await perfilDe(bId)).toEqual({ usuarioId: bId, rol: "dueno", local: null });
    expect(await perfilDe(aId)).toEqual({ usuarioId: aId, rol: "encargado", local: 1 });
    // B sigue adentro y con su clave de siempre; no hay cuenta nueva.
    expect(await sigueAdentro(hB)).toBe(true);
    expect(await sigueAdentro(await entrar("b3@duenos.test", "clave-larga-123"))).toBe(true);
    expect((await b.db.select().from(user)).length).toBe(usuariosAntes);
  });

  describe("cambiar mi clave", () => {
    let h: Headers;
    beforeAll(async () => {
      await crearUsuario(b.db, { nombre: "Dani", email: "dani@lavadero.test", clave: "clave-de-dani", rol: 2 });
      h = await entrar("dani@lavadero.test", "clave-de-dani");
    });

    it("sin sesión: 401", async () => {
      const r = await atenderCambioDeClave(a, new Headers(), { actual: "clave-de-dani", nueva: "otra-clave-1", repetida: "otra-clave-1" });
      expect(r.status).toBe(401);
      expect(await json(r)).toEqual({ error: "Hay que entrar." });
    });

    it("clave actual equivocada: «La clave actual no es correcta.» y la clave no cambia", async () => {
      const r = await atenderCambioDeClave(a, h, { actual: "no-es-la-mia", nueva: "otra-clave-1", repetida: "otra-clave-1" });
      expect(r.status).toBe(400);
      expect(await json(r)).toEqual({ error: "La clave actual no es correcta." });
      expect(await sigueAdentro(h)).toBe(true);
      await noEntra("dani@lavadero.test", "otra-clave-1");
    });

    it("nueva corta o que no coincide: 400 con el motivo y la clave no cambia", async () => {
      let r = await atenderCambioDeClave(a, h, { actual: "clave-de-dani", nueva: "corta", repetida: "corta" });
      expect(r.status).toBe(400);
      expect(await json(r)).toEqual({ error: "La clave nueva tiene que tener al menos 8 caracteres." });
      r = await atenderCambioDeClave(a, h, { actual: "clave-de-dani", nueva: "otra-clave-1", repetida: "otra-clave-2" });
      expect(r.status).toBe(400);
      expect(await json(r)).toEqual({ error: "Las claves nuevas no coinciden." });
      r = await atenderCambioDeClave(a, h, null);
      expect(r.status).toBe(400);
      expect(await json(r)).toEqual({ error: "La clave nueva tiene que tener al menos 8 caracteres." });
      await noEntra("dani@lavadero.test", "otra-clave-1");
    });

    it("con la actual bien: entra con la nueva, la vieja ya no, y se cierran las otras sesiones (esta sigue con la cookie nueva)", async () => {
      const otra = await entrar("dani@lavadero.test", "clave-de-dani");
      const r = await atenderCambioDeClave(a, h, { actual: "clave-de-dani", nueva: "clave-nueva-de-dani", repetida: "clave-nueva-de-dani" });
      expect(r.status).toBe(200);
      expect(await sigueAdentro(otra)).toBe(false);
      const cookie = r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
      expect(await sigueAdentro(new Headers({ cookie }))).toBe(true);
      await noEntra("dani@lavadero.test", "clave-de-dani");
      expect(await sigueAdentro(await entrar("dani@lavadero.test", "clave-nueva-de-dani"))).toBe(true);
    });
  });
});

/**
 * Las altas, bajas, cambios de rol y claves restablecidas van de a una (el
 * candado de transacción 7150002). PGlite tiene una sola conexión: dos pedidos
 * «a la vez» igual corren uno detrás del otro, así que un test de carrera solo
 * no prueba el candado. Lo que sí se puede ver en PGlite:
 * - que el candado es lo primero que corre cada operación, antes de leer nada
 *   (las consultas, en orden, con el logger de Drizzle);
 * - que la transacción lo tiene tomado cuando escribe `perfiles` o `account`
 *   (un trigger que mira `pg_locks` en el momento de cada escritura).
 * Con eso, en Postgres de verdad (Neon), dos de estas operaciones no se pueden
 * pisar: la segunda espera al candado y recién después lee lo que dejó la primera.
 */
describe("de a uno por vez", () => {
  let c: BaseDePrueba;
  let conLog: Base;
  const consultas: string[] = [];
  let dueno: Contexto;
  const json = async (r: Response) => (await r.json()) as Record<string, unknown>;
  const conMail = async (email: string) => (await c.db.select().from(user).where(eq(user.email, email))).length;

  beforeAll(async () => {
    c = await crearBaseDePrueba();
    conLog = drizzle(c.cliente, { schema: esquema, logger: { logQuery: (q) => void consultas.push(q) } });
    const id = (await crearUsuario(c.db, { nombre: "Jefa", email: "jefa@lavadero.test", clave: "clave-de-la-jefa", rol: "dueno" })).id;
    dueno = (await accesoA(c.db).contextoDe({ user: { id } }))!;
    await c.cliente.exec(`
      CREATE TABLE testigo (tabla text NOT NULL, con_candado boolean NOT NULL);
      CREATE FUNCTION anotar() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        INSERT INTO testigo VALUES (TG_TABLE_NAME, EXISTS (
          SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND objid = 7150002 AND pid = pg_backend_pid() AND granted));
        RETURN NULL;
      END $$;
      CREATE TRIGGER anotar AFTER INSERT OR UPDATE OR DELETE ON perfiles FOR EACH ROW EXECUTE FUNCTION anotar();
      CREATE TRIGGER anotar AFTER INSERT OR UPDATE OR DELETE ON account FOR EACH ROW EXECUTE FUNCTION anotar();
    `);
  });

  afterAll(async () => {
    await c.cerrar();
  });

  it("alta, cambio de rol, restablecer clave y baja: el candado va antes de cualquier lectura y está tomado en cada escritura", async () => {
    const correr = async (pedido: PedidoUsuarios) => {
      consultas.length = 0;
      await c.cliente.exec("DELETE FROM testigo");
      const r = await atenderUsuarios(conLog, dueno, pedido);
      expect(r.status).toBeLessThan(300);
      expect(consultas[0]).toMatch(/^select pg_advisory_xact_lock\(\$1\)/i);
      const { rows } = await c.cliente.query<{ tabla: string; con_candado: boolean }>("SELECT * FROM testigo");
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.filter((f) => !f.con_candado)).toEqual([]);
      return r;
    };
    const { usuario } = (await json(await correr({ accion: "alta", cuerpo: { nombre: "Fede", email: "fede@lavadero.test", rol: 1 } }))) as {
      usuario: { id: string };
    };
    await correr({ accion: "rol", id: usuario.id, cuerpo: { rol: 2 } });
    await correr({ accion: "clave", id: usuario.id });
    await correr({ accion: "baja", id: usuario.id });
  });

  it("dos altas a la vez con el mismo mail: entra una y la otra es 400 «Ya hay una cuenta…»", async () => {
    const alta: PedidoUsuarios = { accion: "alta", cuerpo: { nombre: "Eva", email: "eva@lavadero.test", rol: 1 } };
    const respuestas = await Promise.all([atenderUsuarios(c.db, dueno, alta), atenderUsuarios(c.db, dueno, alta)]);
    expect(respuestas.map((r) => r.status).sort()).toEqual([201, 400]);
    expect(await json(respuestas.find((r) => r.status === 400)!)).toEqual({ error: "Ya hay una cuenta con el mail eva@lavadero.test." });
    expect(await conMail("eva@lavadero.test")).toBe(1);
  });

  it("si igual choca con el mail único de la base (23505), es 400 con el motivo, no 500, y no crea nada", async () => {
    // Otra cuenta con el mismo mail aparece entre la búsqueda y el alta: el índice único de "user" la frena.
    await c.cliente.exec(`
      CREATE FUNCTION colarse() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF pg_trigger_depth() = 1 THEN
          INSERT INTO "user" (id, name, email, email_verified) VALUES ('colado', 'Colado', NEW.email, true);
        END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER colarse BEFORE INSERT ON "user" FOR EACH ROW WHEN (NEW.email = 'carrera@lavadero.test') EXECUTE FUNCTION colarse();
    `);
    try {
      const usuariosAntes = (await c.db.select().from(user)).length;
      const r = await atenderUsuarios(c.db, dueno, { accion: "alta", cuerpo: { nombre: "Gus", email: "carrera@lavadero.test", rol: 2 } });
      expect(r.status).toBe(400);
      expect(await json(r)).toEqual({ error: "Ya hay una cuenta con el mail carrera@lavadero.test." });
      await expect(crearUsuario(c.db, { nombre: "Gus", email: "carrera@lavadero.test", clave: "clave-larga-123", rol: 2 })).rejects.toThrow(
        new UsuarioInvalido("Ya hay una cuenta con el mail carrera@lavadero.test."),
      );
      expect((await c.db.select().from(user)).length).toBe(usuariosAntes);
      expect(await conMail("carrera@lavadero.test")).toBe(0);
    } finally {
      await c.cliente.exec(`DROP TRIGGER colarse ON "user"; DROP FUNCTION colarse();`);
    }
  });
});

describe("Ajustes › Usuarios", () => {
  it("«Cambiar mi clave» abre la hoja de la app: la pestaña no monta otra (ids repetidos)", () => {
    const html = renderToStaticMarkup(createElement(AjustesUsuarios, { estado: estadoInicial(), cambiarClave: () => {} }));
    expect(html).toContain("Cambiar mi clave");
    expect(html).not.toContain("<dialog");
    expect(html).not.toContain('id="titulo-entra"');
  });
});
