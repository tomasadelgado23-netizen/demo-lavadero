import { createHash } from "node:crypto";

import { asc, eq } from "drizzle-orm";

import type { DatosAltaCliente } from "@/lib/acciones/alta-cliente";
import { accesoA, type Base, type Contexto } from "@/lib/servidor/acceso";
import { procesarComandos } from "@/lib/servidor/comandos";
import { perfiles } from "@/lib/servidor/esquema";

/*
 * Los clientes de la planilla entran como comandos `altaCliente` del dueño,
 * por el mismo servidor que todo lo demás (S6, D1). El id sale del teléfono:
 * correr el importador de nuevo reenvía los mismos ids y no duplica nada.
 */

type Lote = Parameters<typeof procesarComandos>[2];

/** UUID fijo para cada teléfono (el servidor solo acepta ids UUID). */
export function idDeAlta(telefono: string): string {
  const h = createHash("sha256").update(`importar-planilla:${telefono}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export const comandosDeAlta = (clientes: DatosAltaCliente[], hora: number): Lote =>
  clientes.map((datos) => ({ id: idDeAlta(datos.telefono), tipo: "altaCliente", datos, hora }));

/** El contexto del (primer) usuario dueño, armado como en cualquier pedido. */
export async function contextoDelDueno(db: Base): Promise<Contexto> {
  const [dueno] = await db.select({ id: perfiles.usuarioId }).from(perfiles).where(eq(perfiles.rol, "dueno")).orderBy(asc(perfiles.usuarioId)).limit(1);
  const ctx = dueno ? await accesoA(db).contextoDe({ user: { id: dueno.id } }) : null;
  if (!ctx) throw new Error("No hay un usuario dueño en la base: crealo antes de importar.");
  return ctx;
}

export const importarClientes = (db: Base, ctx: Contexto, clientes: DatosAltaCliente[], hora: number) =>
  procesarComandos(db, ctx, comandosDeAlta(clientes, hora));
