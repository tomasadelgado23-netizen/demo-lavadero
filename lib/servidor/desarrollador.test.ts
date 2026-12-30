import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { crearBaseDePrueba, type BaseDePrueba } from "@/test/base-de-prueba";
import { sinEntornoDeAuth } from "@/test/entorno-de-auth";
import { accesoA, type Contexto } from "./acceso";
import { procesarComandos, traerEstado } from "./comandos";
import { acciones, perfiles } from "./esquema";
import { atenderUsuarios, crearUsuario, UsuarioInvalido, type PedidoUsuarios } from "./usuarios";

/**
 * El rol «Desarrollador» (Tomás y Ezequiel): puede lo mismo que un dueño, pero
 * no cuenta como dueño. El dueño lo ve en la lista, pero no lo toca: el rol, la
 * clave y la baja son cosa de otro desarrollador.
 */

sinEntornoDeAuth();

const SOLO_DEV_DA = "Solo un desarrollador puede dar ese rol.";
const SOLO_DEV_CAMBIA = "A un desarrollador solo lo cambia otro desarrollador.";

let b: BaseDePrueba | undefined;
let ids: Record<"dueno" | "dev" | "enc", string>;

beforeEach(async () => {
  await b?.cerrar();
  b = await crearBaseDePrueba();
  const crear = async (nombre: string, rol: "dueno" | "desarrollador" | 1) =>
    (await crearUsuario(b!.db, { nombre, email: `${nombre.toLowerCase()}@lavadero.test`, clave: "clave-larga-123", rol })).id;
  ids = { dueno: await crear("Jefe", "dueno"), dev: await crear("Dev", "desarrollador"), enc: await crear("Marcos", 1) };
});
afterAll(() => b?.cerrar());

const ctx = async (quien: keyof typeof ids) => (await accesoA(b!.db).contextoDe({ user: { id: ids[quien] } })) as Contexto;
const pedir = async (quien: keyof typeof ids, pedido: PedidoUsuarios) => {
  const r = await atenderUsuarios(b!.db, await ctx(quien), pedido);
  return { status: r.status, cuerpo: r.status === 204 ? null : ((await r.json()) as Record<string, unknown>) };
};
const perfilDe = async (id: string) => (await b!.db.select().from(perfiles).where(eq(perfiles.usuarioId, id)))[0] ?? null;
const DEV = { rol: "desarrollador", local: null };

describe("el desarrollador en el negocio", () => {
  it("queda sin local y el servidor lo reconoce como desarrollador", async () => {
    expect(await perfilDe(ids.dev)).toEqual({ usuarioId: ids.dev, ...DEV });
    expect((await ctx("dev")).rol).toBe("desarrollador");
  });

  it("la base no acepta un desarrollador con local", async () => {
    await expect(b!.db.update(perfiles).set({ local: 1 }).where(eq(perfiles.usuarioId, ids.dev))).rejects.toThrow();
  });

  it("manda lo que es solo del dueño, en los dos locales, y ve todo", async () => {
    const real = new Date();
    const lote = ([1, 2] as const).map((local) => ({ id: randomUUID(), tipo: "nombrarLocal", datos: { local, nombre: `Sucursal ${local}` }, hora: real.getTime() - 86_400_000 }));
    const r = await procesarComandos(b!.db, await ctx("dev"), lote, real);
    expect(r.map((x) => [x.aceptada, x.motivo])).toEqual([[true, null], [true, null]]);

    const delDev = await traerEstado(b!.db, await ctx("dev"), null);
    const delDueno = await traerEstado(b!.db, await ctx("dueno"), null);
    expect(delDev).toEqual({ ...delDueno, rol: "desarrollador" });
    // Al día: la segunda vez no viaja nada.
    expect(await traerEstado(b!.db, await ctx("dev"), { seq: delDev!.seq, rol: "desarrollador", usuario: ids.dev })).toBeNull();
    expect(await accesoA(b!.db).accionesDesde(await ctx("dev"), 0)).toHaveLength(2);
  });

  it("lo que se le rechaza queda guardado sin local, como al dueño", async () => {
    const id = randomUUID();
    const [r] = await procesarComandos(b!.db, await ctx("dev"), [{ id, tipo: "cerrarDia", datos: {}, hora: Date.now() }], new Date());
    expect(r.aceptada).toBe(false);
    const [fila] = await b!.db.select().from(acciones).where(eq(acciones.id, id));
    expect(fila.local).toBeNull();
  });
});

describe("quién maneja a los desarrolladores", () => {
  it("el dueño lo ve en la lista con su rol", async () => {
    const { status, cuerpo } = await pedir("dueno", { accion: "listar" });
    expect(status).toBe(200);
    expect((cuerpo!.usuarios as { id: string; rol: unknown }[]).find((u) => u.id === ids.dev)?.rol).toBe("desarrollador");
  });

  it("el dueño no puede dar el rol, ni en un alta ni cambiándolo: 403 y no cambia nada", async () => {
    const alta = { accion: "alta", cuerpo: { nombre: "Otro", email: "otro@lavadero.test", rol: "desarrollador" } } as const;
    expect(await pedir("dueno", alta)).toEqual({ status: 403, cuerpo: { error: SOLO_DEV_DA } });
    expect(await pedir("dueno", { accion: "rol", id: ids.enc, cuerpo: { rol: "desarrollador" } })).toEqual({ status: 403, cuerpo: { error: SOLO_DEV_DA } });
    expect(await perfilDe(ids.enc)).toEqual({ usuarioId: ids.enc, rol: "encargado", local: 1 });
    expect(await b!.db.select().from(perfiles)).toHaveLength(3);
  });

  it("el dueño no le cambia el rol ni la clave (entraría como él): 403 y sigue igual", async () => {
    expect(await pedir("dueno", { accion: "rol", id: ids.dev, cuerpo: { rol: 1 } })).toEqual({ status: 403, cuerpo: { error: SOLO_DEV_CAMBIA } });
    expect(await pedir("dueno", { accion: "clave", id: ids.dev })).toEqual({ status: 403, cuerpo: { error: SOLO_DEV_CAMBIA } });
    expect(await perfilDe(ids.dev)).toEqual({ usuarioId: ids.dev, ...DEV });
  });

  it("el dueño no lo puede dar de baja: 403 y sigue entrando; otro desarrollador, sí", async () => {
    expect(await pedir("dueno", { accion: "baja", id: ids.dev })).toEqual({ status: 403, cuerpo: { error: SOLO_DEV_CAMBIA } });
    expect(await perfilDe(ids.dev)).toEqual({ usuarioId: ids.dev, ...DEV });
    const otro = await crearUsuario(b!.db, { nombre: "Eze", email: "eze@lavadero.test", clave: "clave-larga-123", rol: "desarrollador" });
    expect((await pedir("dev", { accion: "baja", id: otro.id })).status).toBe(204);
    expect(await perfilDe(otro.id)).toBeNull();
  });
  it("el dueño sigue dando de baja a un encargado", async () => {
    expect((await pedir("dueno", { accion: "baja", id: ids.enc })).status).toBe(204);
    expect(await perfilDe(ids.enc)).toBeNull();
  });

  it("un desarrollador da el rol, lo cambia y restablece la clave de otro", async () => {
    const { status, cuerpo } = await pedir("dev", { accion: "alta", cuerpo: { nombre: "Eze", email: "eze@lavadero.test", rol: "desarrollador" } });
    expect(status).toBe(201);
    const { id } = cuerpo!.usuario as { id: string };
    expect(await perfilDe(id)).toEqual({ usuarioId: id, ...DEV });
    expect((await pedir("dev", { accion: "clave", id })).status).toBe(200);
    expect((await pedir("dev", { accion: "rol", id, cuerpo: { rol: 2 } })).status).toBe(200);
    expect((await pedir("dev", { accion: "rol", id, cuerpo: { rol: "desarrollador" } })).status).toBe(200);
    expect(await perfilDe(id)).toEqual({ usuarioId: id, ...DEV });
  });

  it("no cuenta como dueño: con él solo, el último dueño no se puede sacar", async () => {
    const queda = { status: 400, cuerpo: { error: "Tiene que quedar al menos un dueño." } };
    expect(await pedir("dev", { accion: "baja", id: ids.dueno })).toEqual(queda);
    expect(await pedir("dev", { accion: "rol", id: ids.dueno, cuerpo: { rol: "desarrollador" } })).toEqual(queda);
    expect(await perfilDe(ids.dueno)).toEqual({ usuarioId: ids.dueno, rol: "dueno", local: null });
  });

  it("no se cambia el rol a sí mismo", async () => {
    expect(await pedir("dev", { accion: "rol", id: ids.dev, cuerpo: { rol: "dueno" } })).toEqual({ status: 400, cuerpo: { error: "No podés cambiar tu propio rol." } });
    expect(await perfilDe(ids.dev)).toEqual({ usuarioId: ids.dev, ...DEV });
  });

  it("vale el rol de ahora, no el del pedido: un desarrollador que pasó a dueño no maneja desarrolladores", async () => {
    const viejo = await ctx("dev");
    const otro = await crearUsuario(b!.db, { nombre: "Eze", email: "eze@lavadero.test", clave: "clave-larga-123", rol: "desarrollador" });
    await b!.db.update(perfiles).set({ rol: "dueno" }).where(eq(perfiles.usuarioId, ids.dev));
    const pedidos: PedidoUsuarios[] = [
      { accion: "clave", id: otro.id },
      { accion: "rol", id: otro.id, cuerpo: { rol: 1 } },
      { accion: "baja", id: otro.id },
      { accion: "rol", id: ids.enc, cuerpo: { rol: "desarrollador" } },
    ];
    for (const p of pedidos) expect((await atenderUsuarios(b!.db, viejo, p)).status).toBe(403);
    expect(await perfilDe(otro.id)).toEqual({ usuarioId: otro.id, ...DEV });
    expect(await perfilDe(ids.enc)).toEqual({ usuarioId: ids.enc, rol: "encargado", local: 1 });
  });

  it("un encargado no maneja usuarios: 403", async () => {
    expect((await pedir("enc", { accion: "baja", id: ids.dev })).status).toBe(403);
    expect(await perfilDe(ids.dev)).toEqual({ usuarioId: ids.dev, ...DEV });
  });

  it("un rol que no existe sigue siendo inválido", async () => {
    await expect(crearUsuario(b!.db, { nombre: "X", email: "x@lavadero.test", clave: "clave-larga-123", rol: "admin" as never })).rejects.toThrow(
      new UsuarioInvalido("El rol es «dueno», «desarrollador», 1 o 2."),
    );
  });
});
