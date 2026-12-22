import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";

import * as esquema from "@/lib/servidor/esquema";

/**
 * Postgres de verdad, en memoria (PGlite = Postgres en WASM). Se le aplican
 * los mismos archivos de `drizzle/` que van a Neon: si el esquema y las
 * migraciones divergen, los tests dejan de pasar.
 */
export async function crearBaseDePrueba() {
  const cliente = new PGlite();
  const db = drizzle(cliente, { schema: esquema });

  const carpeta = join(process.cwd(), "drizzle");
  const migraciones = readdirSync(carpeta)
    .filter((archivo) => archivo.endsWith(".sql"))
    .sort();

  for (const archivo of migraciones) {
    const sql = readFileSync(join(carpeta, archivo), "utf8");
    for (const sentencia of sql.split("--> statement-breakpoint")) {
      const limpia = sentencia.trim();
      if (limpia) await cliente.exec(limpia);
    }
  }

  return { db, cliente, cerrar: () => cliente.close() };
}

export type BaseDePrueba = Awaited<ReturnType<typeof crearBaseDePrueba>>;

/** La fila que crea Better Auth al registrarse, y opcionalmente su perfil. */
export async function crearUsuarioDePrueba(
  db: BaseDePrueba["db"],
  email: string,
  perfil?: { rol: "dueno"; local: null } | { rol: "encargado"; local: 1 | 2 },
) {
  const id = `usr_${email}`;
  await db.insert(esquema.user).values({ id, name: email, email, emailVerified: true });
  if (perfil) {
    await db
      .insert(esquema.perfiles)
      .values({ usuarioId: id, rol: perfil.rol, local: perfil.local });
  }
  return id;
}
