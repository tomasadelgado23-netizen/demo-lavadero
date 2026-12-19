import { timingSafeEqual } from "node:crypto";

import { DIA, inicioDelDia, minutosDelDia } from "@/lib/formato";
import { HORA_REPORTE } from "@/lib/negocio";
import type { Resultado } from "@/lib/sincronizacion/cola";
import { horaDePared } from "@/lib/sincronizacion/reloj";
import { accesoA, type Base } from "./acceso";
import { procesarComandos } from "./comandos";

/*
 * El cierre de las 21, todos los días (S5): lo corre el cron de Vercel
 * (`vercel.json`) contra `GET /api/cron/cierre`. Es un comando más
 * (`cerrarDia`), con el contexto del sistema: queda en `acciones` y los equipos
 * lo reciben como cualquier cambio. Su id sale del día, así que correrlo dos
 * veces el mismo día devuelve lo mismo y no cierra de nuevo.
 */

/** El día que toca cerrar (su inicio, hora de pared): hoy desde las 21; antes, el de ayer. */
export function diaACerrar(hora: number): number {
  const hoy = inicioDelDia(hora);
  return minutosDelDia(hora) >= HORA_REPORTE ? hoy : hoy - DIA;
}

/** «2026-12-18»: la fecha del día, para el id del comando y la respuesta. */
const fecha = (dia: number) => new Date(dia).toISOString().slice(0, 10);

/** El id del cierre de ese día. No es un UUID: ningún equipo lo puede mandar (ver `leerLote`). */
export const idDelCierre = (dia: number) => `cierre:${fecha(dia)}`;

/** Cierra el día que toca a la hora `real`. Si ese día ya se cerró, devuelve el resultado de entonces. */
export async function cerrarElDia(db: Base, real: Date): Promise<{ dia: string; resultado: Resultado }> {
  const hora = horaDePared(real);
  const dia = diaACerrar(hora);
  const ctx = await accesoA(db).contextoDelSistema();
  const [resultado] = await procesarComandos(db, ctx, [{ id: idDelCierre(dia), tipo: "cerrarDia", datos: { dia }, hora }]);
  return { dia: fecha(dia), resultado };
}

/** Si el pedido trae `Authorization: Bearer <CRON_SECRET>`. Sin secreto configurado, nadie pasa. */
export function esDelCron(autorizacion: string | null, secreto: string | undefined): boolean {
  if (!secreto || !autorizacion) return false;
  const esperado = Buffer.from(`Bearer ${secreto}`);
  const recibido = Buffer.from(autorizacion);
  return esperado.length === recibido.length && timingSafeEqual(esperado, recibido);
}

/** `GET /api/cron/cierre`. 401 sin el secreto del cron; la base se pide recién después (D3). */
export async function atenderCierre(base: () => Base, autorizacion: string | null, secreto: string | undefined, real: Date): Promise<Response> {
  if (!esDelCron(autorizacion, secreto)) return Response.json({ error: "No autorizado." }, { status: 401 });
  const { dia, resultado } = await cerrarElDia(base(), real);
  return Response.json({ dia, aceptada: resultado.aceptada, motivo: resultado.motivo, seq: resultado.seq });
}
