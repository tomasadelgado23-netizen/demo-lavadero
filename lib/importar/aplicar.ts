import { createHash } from "node:crypto";

import { asc, eq } from "drizzle-orm";

import { altaCliente, type DatosAltaCliente } from "@/lib/acciones/alta-cliente";
import { accesoA, type Base, type Contexto } from "@/lib/servidor/acceso";
import { estadoInicial, procesarComandos } from "@/lib/servidor/comandos";
import { perfiles } from "@/lib/servidor/esquema";
import type { Estado } from "@/lib/tipos";

/*
 * Los clientes de la planilla entran como comandos `altaCliente` del dueño,
 * por el mismo servidor que todo lo demás (S6, D1). El id sale del teléfono y
 * de los datos: correr el importador de nuevo con la misma planilla reenvía
 * los mismos ids y no duplica nada; con la planilla corregida, lo nuevo se
 * aplica (y `altaCliente` nunca pisa lo que el cliente ya tiene).
 */

type Lote = Parameters<typeof procesarComandos>[2];

/** UUID fijo para cada alta (el servidor solo acepta ids UUID): teléfono y datos, sin importar el orden de las claves. */
export function idDeAlta(datos: DatosAltaCliente): string {
  const clave = JSON.stringify([datos.telefono, datos.nombre, datos.patente ?? null, datos.modelo ?? null]);
  const h = createHash("sha256").update(`importar-planilla:${clave}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export const comandosDeAlta = (clientes: DatosAltaCliente[], hora: number): Lote =>
  clientes.map((datos) => ({ id: idDeAlta(datos), tipo: "altaCliente", datos, hora }));

/** El contexto del (primer) usuario dueño, armado como en cualquier pedido. */
export async function contextoDelDueno(db: Base): Promise<Contexto> {
  const [dueno] = await db.select({ id: perfiles.usuarioId }).from(perfiles).where(eq(perfiles.rol, "dueno")).orderBy(asc(perfiles.usuarioId)).limit(1);
  const ctx = dueno ? await accesoA(db).contextoDe({ user: { id: dueno.id } }) : null;
  if (!ctx) throw new Error("No hay un usuario dueño en la base: crealo antes de importar.");
  return ctx;
}

/** `real`: el reloj del servidor (ver `procesarComandos`). */
export const importarClientes = (db: Base, ctx: Contexto, clientes: DatosAltaCliente[], hora: number, real: Date = new Date()) =>
  procesarComandos(db, ctx, comandosDeAlta(clientes, hora), real);

/** Las altas sobre un negocio vacío, con la misma regla que el servidor: para `--simular` sin la base. */
export const simularAltas = (clientes: DatosAltaCliente[]): Estado =>
  clientes.reduce((e, datos) => {
    const r = altaCliente(e, datos, idDeAlta(datos));
    return r.ok ? r.estado : e;
  }, estadoInicial());

/**
 * Cuántas patentes de la planilla no quedaron en su cliente porque ya son de
 * otro (`altaCliente` no las suma). `estado`: el que quedó después de las altas.
 */
export function patentesDeOtro(estado: Estado, clientes: DatosAltaCliente[]): number {
  return clientes.filter(({ telefono, patente }) => {
    if (!patente) return false;
    const suyo = estado.clientes.find((c) => c.telefono === telefono);
    return !suyo?.autos.includes(patente) && estado.clientes.some((c) => c !== suyo && c.autos.includes(patente));
  }).length;
}
