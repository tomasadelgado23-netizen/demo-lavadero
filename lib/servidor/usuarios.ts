import { randomInt } from "node:crypto";

import { isAPIError } from "better-auth/api";
import { asc, eq, sql } from "drizzle-orm";

import { puedeEditarUsuario, rolesQueDa, veTodo } from "@/lib/acceso";
import type { LocalId } from "@/lib/tipos/basicos";
import { rolDePerfil, SIN_PERFIL, USUARIO_SISTEMA, type Base, type Contexto, type Rol, type SinPerfil } from "./acceso";
import { armarAuth } from "./auth";
import { perfiles, user } from "./esquema";

/**
 * Alta de cuentas (S3, L6): el registro público está cerrado y las cuentas las
 * crea el sistema. El usuario y su clave pasan por la API de Better Auth
 * instalada (su hash, su `internalAdapter`); el perfil con el rol va en la
 * misma transacción, así nunca queda una cuenta sin rol o un rol sin cuenta.
 *
 * Desde la app (onboarding S1) el dueño da de alta, cambia el rol, restablece
 * la clave y da de baja; cada uno cambia la suya. No pasa por la lista de
 * comandos: es acceso, no datos del negocio.
 */

export type DatosUsuario = { nombre: string; email: string; clave: string; rol: Rol };

/** Lo que no se puede hacer, con el motivo para mostrarlo tal cual (400). */
export class UsuarioInvalido extends Error {
  constructor(motivo: string) {
    super(motivo);
    this.name = "UsuarioInvalido";
  }
}

/** El usuario no existe o ya fue dado de baja (404). */
class UsuarioSinAcceso extends Error {
  constructor() {
    super("Ese usuario no existe o ya no tiene acceso.");
    this.name = "UsuarioSinAcceso";
  }
}

/** Quien pide no puede hacer eso: ya no es dueño cuando le toca el turno, o es cosa de un desarrollador (403). */
class SinPermiso extends Error {
  constructor(motivo = "Solo el dueño maneja los usuarios.") {
    super(motivo);
    this.name = "SinPermiso";
  }
}

/** El mail ya está en la base: el índice único de `user` frenó el alta (SQLSTATE 23505). */
function esDuplicado(e: unknown): boolean {
  for (let x = e; x instanceof Object; x = (x as { cause?: unknown }).cause) {
    if ((x as { code?: unknown }).code === "23505") return true;
  }
  return false;
}

/** El mínimo de Better Auth: con menos, igual no dejaría entrar. */
const CLAVE_MINIMA = 8;
const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LOCALES: readonly LocalId[] = [1, 2];
const ROL_INVALIDO = "El rol es «dueno», «desarrollador», 1 o 2.";
const SOLO_DEV_DA = "Solo un desarrollador puede dar ese rol.";
const SOLO_DEV_CAMBIA = "A un desarrollador solo lo cambia otro desarrollador.";
const esRol = (rol: unknown): rol is Rol => rol === "dueno" || rol === "desarrollador" || LOCALES.includes(rol as LocalId);

/** Las altas, bajas, cambios de rol y claves restablecidas, de a uno: así dos dueños a la vez no dejan el negocio sin dueño. */
const CANDADO_USUARIOS = 7_150_002;

const valoresDePerfil = (usuarioId: string, rol: Rol) =>
  veTodo(rol) ? { usuarioId, rol, local: null } : { usuarioId, rol: "encargado" as const, local: rol };

type Transaccion = Parameters<Parameters<Base["transaction"]>[0]>[0];

const tomarCandado = (tx: Transaccion) => tx.execute(sql`SELECT pg_advisory_xact_lock(${CANDADO_USUARIOS})`);

/**
 * Toma el candado: lo primero de la transacción, antes de leer nada. Del
 * `autor`, revisa adentro que siga siendo dueño o desarrollador (el contexto se
 * armó antes de esperar) y devuelve su rol de ahora.
 */
async function enTurno(tx: Transaccion, autor: string) {
  await tomarCandado(tx);
  const [perfil] = await tx.select({ rol: perfiles.rol, local: perfiles.local }).from(perfiles).where(eq(perfiles.usuarioId, autor));
  const rol = perfil ? rolDePerfil(perfil) : null;
  if (rol === null || !veTodo(rol)) throw new SinPermiso();
  return rol;
}

/** `autor`: el dueño que da el alta desde la app; sin él (el script), no se revisa quién. */
export async function crearUsuario(db: Base, datos: DatosUsuario, autor?: string) {
  const nombre = datos.nombre.trim();
  const email = datos.email.trim().toLowerCase();
  const { clave, rol } = datos;
  if (!nombre) throw new UsuarioInvalido("Falta el nombre.");
  if (!MAIL.test(email)) throw new UsuarioInvalido("El mail no es válido.");
  if (clave.length < CLAVE_MINIMA) throw new UsuarioInvalido(`La clave tiene que tener al menos ${CLAVE_MINIMA} caracteres.`);
  if (!esRol(rol)) throw new UsuarioInvalido(ROL_INVALIDO);

  try {
    return await alta(db, { nombre, email, clave, rol }, autor);
  } catch (e) {
    // Con el candado no pasa; si igual otra cuenta con el mail entra antes, es el mismo motivo, no un 500.
    if (esDuplicado(e)) throw new UsuarioInvalido(`Ya hay una cuenta con el mail ${email}.`);
    throw e;
  }
}

async function alta(db: Base, { nombre, email, clave, rol }: DatosUsuario, autor?: string) {
  return db.transaction(async (tx) => {
    if (autor === undefined) await tomarCandado(tx);
    else if (!rolesQueDa(await enTurno(tx, autor)).includes(rol)) throw new SinPermiso(SOLO_DEV_DA);
    // Better Auth armado sobre la transacción: si falla el perfil, se deshace también el usuario.
    const ctx = await armarAuth(tx).$context;
    const existente = await ctx.internalAdapter.findUserByEmail(email);
    let id: string;
    if (existente) {
      id = existente.user.id;
      const [perfil] = await tx.select({ rol: perfiles.rol }).from(perfiles).where(eq(perfiles.usuarioId, id));
      // El usuario del sistema no entra nunca; uno con perfil ya tiene acceso.
      if (perfil || id === USUARIO_SISTEMA) throw new UsuarioInvalido(`Ya hay una cuenta con el mail ${email}.`);
      // Dado de baja: vuelve el mismo usuario (sus acciones siguen siendo suyas), con el nombre y la clave de ahora.
      await ctx.internalAdapter.updateUser(id, { name: nombre });
      await ctx.internalAdapter.deleteUserSessions(id);
      await ctx.internalAdapter.deleteAccounts(id);
    } else {
      id = (await ctx.internalAdapter.createUser({ name: nombre, email, emailVerified: true }, { method: "admin" })).id;
    }

    const hash = await ctx.password.hash(clave);
    await ctx.internalAdapter.linkAccount({ userId: id, providerId: "credential", accountId: id, password: hash });
    await tx.insert(perfiles).values(valoresDePerfil(id, rol));

    return { id, email, rol };
  });
}

/** Lo que ve el dueño de cada usuario: nunca claves ni sesiones. */
export type UsuarioDeLaLista = { id: string; nombre: string; email: string; rol: Rol; alta: string };

async function listar(db: Base, id?: string): Promise<UsuarioDeLaLista[]> {
  const filas = await db
    .select({ id: user.id, nombre: user.name, email: user.email, alta: user.createdAt, rol: perfiles.rol, local: perfiles.local })
    .from(user)
    .innerJoin(perfiles, eq(perfiles.usuarioId, user.id))
    .where(id === undefined ? undefined : eq(user.id, id))
    .orderBy(asc(user.createdAt));
  return filas.map((f) => ({
    id: f.id,
    nombre: f.nombre,
    email: f.email,
    rol: rolDePerfil(f),
    alta: f.alta.toISOString(),
  }));
}

/** Una clave para dictar o pegar: sin letras que se confundan (0/o, 1/l/i). Unos 59 bits. */
const LETRAS = "abcdefghjkmnpqrstuvwxyz23456789";
function claveTemporal() {
  const grupo = () => Array.from({ length: 4 }, () => LETRAS[randomInt(LETRAS.length)]).join("");
  return `${grupo()}-${grupo()}-${grupo()}`;
}

/** Sobre un usuario con acceso, de a uno por vez y si el que pide sigue siendo dueño. Le pasa a `hacer` su rol de ahora y el de quien pide. */
async function conUsuario<T>(db: Base, ctx: Contexto, id: string, hacer: (tx: Transaccion, rol: Rol, autor: Rol) => Promise<T>) {
  return db.transaction(async (tx) => {
    const autor = await enTurno(tx, ctx.usuarioId);
    const [perfil] = await tx.select({ rol: perfiles.rol, local: perfiles.local }).from(perfiles).where(eq(perfiles.usuarioId, id));
    if (!perfil) throw new UsuarioSinAcceso();
    return hacer(tx, rolDePerfil(perfil), autor);
  });
}

/** Si `id` es dueño, tiene que quedar otro. */
async function quedaOtroDueno(tx: Transaccion, rolActual: Rol) {
  if (rolActual !== "dueno") return;
  const duenos = await tx.select({ id: perfiles.usuarioId }).from(perfiles).where(eq(perfiles.rol, "dueno"));
  if (duenos.length <= 1) throw new UsuarioInvalido("Tiene que quedar al menos un dueño.");
}

async function cambiarRol(db: Base, ctx: Contexto, id: string, rol: unknown) {
  if (!esRol(rol)) throw new UsuarioInvalido(ROL_INVALIDO);
  await conUsuario(db, ctx, id, async (tx, actual, autor) => {
    if (rol === actual) return;
    if (id === ctx.usuarioId) throw new UsuarioInvalido(actual === "dueno" ? "No podés sacarte el rol de dueño." : "No podés cambiar tu propio rol.");
    if (!puedeEditarUsuario(autor, actual)) throw new SinPermiso(SOLO_DEV_CAMBIA);
    if (!rolesQueDa(autor).includes(rol)) throw new SinPermiso(SOLO_DEV_DA);
    if (rol !== "dueno") await quedaOtroDueno(tx, actual);
    const { rol: tipo, local } = valoresDePerfil(id, rol);
    await tx.update(perfiles).set({ rol: tipo, local }).where(eq(perfiles.usuarioId, id));
  });
  return (await listar(db, id))[0];
}

/** Clave temporal nueva y afuera de todos lados: la vieja ya no entra. */
async function restablecerClave(db: Base, ctx: Contexto, id: string) {
  const clave = claveTemporal();
  await conUsuario(db, ctx, id, async (tx, actual, autor) => {
    if (!puedeEditarUsuario(autor, actual)) throw new SinPermiso(SOLO_DEV_CAMBIA);
    const auth = await armarAuth(tx).$context;
    const hash = await auth.password.hash(clave);
    if (await auth.internalAdapter.findCredentialAccount(id)) await auth.internalAdapter.updatePassword(id, hash);
    else await auth.internalAdapter.linkAccount({ userId: id, providerId: "credential", accountId: id, password: hash });
    await auth.internalAdapter.deleteUserSessions(id);
  });
  return clave;
}

/**
 * Sin perfil, sin sesiones y sin clave: no entra ni ve nada. La fila de `user`
 * queda, porque las acciones que hizo la nombran; un alta con su mail lo vuelve a habilitar.
 */
async function darDeBaja(db: Base, ctx: Contexto, id: string) {
  await conUsuario(db, ctx, id, async (tx, actual, autor) => {
    if (id === ctx.usuarioId) throw new UsuarioInvalido("No podés darte de baja a vos mismo.");
    if (!puedeEditarUsuario(autor, actual)) throw new SinPermiso(SOLO_DEV_CAMBIA);
    await quedaOtroDueno(tx, actual);
    await tx.delete(perfiles).where(eq(perfiles.usuarioId, id));
    const auth = await armarAuth(tx).$context;
    await auth.internalAdapter.deleteUserSessions(id);
    await auth.internalAdapter.deleteAccounts(id);
  });
}

export type PedidoUsuarios =
  | { accion: "listar" }
  | { accion: "alta"; cuerpo: unknown }
  | { accion: "rol"; id: string; cuerpo: unknown }
  | { accion: "clave"; id: string }
  | { accion: "baja"; id: string };

const error = (status: number, mensaje: string) => Response.json({ error: mensaje }, { status });
const campo = (cuerpo: unknown, nombre: string) => (cuerpo as Record<string, unknown> | null)?.[nombre];
const texto = (cuerpo: unknown, nombre: string) => {
  const valor = campo(cuerpo, nombre);
  return typeof valor === "string" ? valor : "";
};

/**
 * `app/api/usuarios/**`, sin HTTP. Todo es del dueño y del desarrollador: 401 sin sesión, 403 si
 * no es dueño (también si dejó de serlo mientras esperaba su turno), 400 con
 * el motivo, 404 si el usuario no tiene acceso.
 */
export async function atenderUsuarios(db: Base, ctx: Contexto | SinPerfil | null, pedido: PedidoUsuarios): Promise<Response> {
  if (!ctx) return error(401, "Hay que entrar.");
  if (ctx === SIN_PERFIL || !veTodo(ctx.rol) || ctx.sistema) return error(403, "Solo el dueño maneja los usuarios.");
  try {
    switch (pedido.accion) {
      case "listar":
        return Response.json({ usuarios: await listar(db), yo: ctx.usuarioId });
      case "alta": {
        const { cuerpo } = pedido;
        const clave = claveTemporal();
        const rol = campo(cuerpo, "rol") as Rol;
        const { id } = await crearUsuario(db, { nombre: texto(cuerpo, "nombre"), email: texto(cuerpo, "email"), clave, rol }, ctx.usuarioId);
        return Response.json({ usuario: (await listar(db, id))[0], clave }, { status: 201 });
      }
      case "rol":
        return Response.json({ usuario: await cambiarRol(db, ctx, pedido.id, campo(pedido.cuerpo, "rol")) });
      case "clave":
        return Response.json({ clave: await restablecerClave(db, ctx, pedido.id) });
      case "baja":
        await darDeBaja(db, ctx, pedido.id);
        return new Response(null, { status: 204 });
    }
  } catch (e) {
    if (e instanceof UsuarioInvalido) return error(400, e.message);
    if (e instanceof UsuarioSinAcceso) return error(404, e.message);
    if (e instanceof SinPermiso) return error(403, e.message);
    throw e;
  }
}

/**
 * `POST /api/clave`: cualquiera con sesión cambia su clave con la de ahora.
 * Las otras sesiones se cierran; esta sigue, con la cookie nueva que manda Better Auth.
 */
export async function atenderCambioDeClave(auth: ReturnType<typeof armarAuth>, headers: Headers, cuerpo: unknown): Promise<Response> {
  if (!(await auth.api.getSession({ headers }))) return error(401, "Hay que entrar.");
  const actual = texto(cuerpo, "actual");
  const nueva = texto(cuerpo, "nueva");
  if (nueva.length < CLAVE_MINIMA) return error(400, `La clave nueva tiene que tener al menos ${CLAVE_MINIMA} caracteres.`);
  if (nueva !== texto(cuerpo, "repetida")) return error(400, "Las claves nuevas no coinciden.");
  try {
    const r = await auth.api.changePassword({
      body: { currentPassword: actual, newPassword: nueva, revokeOtherSessions: true },
      headers,
      returnHeaders: true,
    });
    const salida = new Headers();
    for (const cookie of r.headers.getSetCookie()) salida.append("set-cookie", cookie);
    return Response.json({ ok: true }, { headers: salida });
  } catch (e) {
    const codigo = isAPIError(e) ? (e.body as { code?: string } | undefined)?.code : undefined;
    if (codigo === "INVALID_PASSWORD") return error(400, "La clave actual no es correcta.");
    if (codigo === "PASSWORD_TOO_LONG") return error(400, "La clave nueva es demasiado larga.");
    if (codigo === "UNAUTHORIZED") return error(401, "Hay que entrar.");
    throw e;
  }
}
