import type { LocalId } from "@/lib/tipos/basicos";
import type { Base, Rol } from "./acceso";
import { armarAuth } from "./auth";
import { perfiles } from "./esquema";

/**
 * Alta de cuentas (S3, L6): el registro público está cerrado y las cuentas las
 * crea el sistema. El usuario y su clave pasan por la API de Better Auth
 * instalada (su hash, su `internalAdapter`); el perfil con el rol va en la
 * misma transacción, así nunca queda una cuenta sin rol o un rol sin cuenta.
 */

export type DatosUsuario = { nombre: string; email: string; clave: string; rol: Rol };

/** Lo que no se puede crear, con el motivo para mostrarlo tal cual. */
export class UsuarioInvalido extends Error {
  constructor(motivo: string) {
    super(motivo);
    this.name = "UsuarioInvalido";
  }
}

/** El mínimo de Better Auth: con menos, igual no dejaría entrar. */
const CLAVE_MINIMA = 8;
const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LOCALES: readonly LocalId[] = [1, 2];

export async function crearUsuario(db: Base, datos: DatosUsuario) {
  const nombre = datos.nombre.trim();
  const email = datos.email.trim().toLowerCase();
  const { clave, rol } = datos;
  if (!nombre) throw new UsuarioInvalido("Falta el nombre.");
  if (!MAIL.test(email)) throw new UsuarioInvalido("El mail no es válido.");
  if (clave.length < CLAVE_MINIMA) throw new UsuarioInvalido(`La clave tiene que tener al menos ${CLAVE_MINIMA} caracteres.`);
  if (rol !== "dueno" && !LOCALES.includes(rol)) throw new UsuarioInvalido("El rol es «dueno», 1 o 2.");

  return db.transaction(async (tx) => {
    // Better Auth armado sobre la transacción: si falla el perfil, se deshace también el usuario.
    const ctx = await armarAuth(tx).$context;
    if (await ctx.internalAdapter.findUserByEmail(email)) {
      throw new UsuarioInvalido(`Ya hay una cuenta con el mail ${email}.`);
    }

    const hash = await ctx.password.hash(clave);
    const usuario = await ctx.internalAdapter.createUser({ name: nombre, email, emailVerified: true }, { method: "admin" });
    await ctx.internalAdapter.linkAccount({ userId: usuario.id, providerId: "credential", accountId: usuario.id, password: hash });
    await tx
      .insert(perfiles)
      .values(rol === "dueno" ? { usuarioId: usuario.id, rol: "dueno", local: null } : { usuarioId: usuario.id, rol: "encargado", local: rol });

    return { id: usuario.id, email, rol };
  });
}
