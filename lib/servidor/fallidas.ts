import { createHash } from "node:crypto";

import { sql } from "drizzle-orm";

import type { Estado, Fallida, LocalId } from "@/lib/tipos";
import { USUARIO_SISTEMA, accesoA, type Base } from "./acceso";
import { CANDADO, REAPLICAR_FALLIDA, aplicarGuardado, cargarEstado, type Aceptada, type DatosReaplicada } from "./comandos";

/*
 * Reaplicar a mano las `fallidas` de una instantánea (`scripts/reaplicar-fallidas.ts`).
 * Nunca se aplican solas: la foto ya tiene lo aceptado después y podrían pisarlo.
 * Primero se simula (qué entraría y qué aceptadas posteriores tocaron lo mismo);
 * después, las elegidas entran al final del log como acciones nuevas del
 * sistema (`REAPLICAR_FALLIDA`), con la original en `datos` (también su hora).
 */

export { REAPLICAR_FALLIDA };

/** Una aceptada posterior que nombra lo mismo que la fallida. */
export type Tocada = { id: string; seq: number; tipo: string };
export type Simulada = Fallida & { aplicaria: boolean; motivoAhora: string | null; tocadas: Tocada[] };
export type Reaplicada = { id: string; nuevoId: string; resultado: "aplicada" | "yaAplicada" | "noEsFallida" | "falla"; motivo: string | null };

/** El id de la acción que reaplica `id`: siempre el mismo (repetir no duplica), con forma de UUID. */
export function idReaplicada(id: string): string {
  const h = createHash("sha256").update(`${REAPLICAR_FALLIDA}:${id}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/**
 * Lo que nombra una acción: su propio id (el de lo que crea) y los `…Id` de sus
 * datos. `<id>:cliente` cuenta como `<id>`. Es una guía para el operador, no una prueba.
 */
function nombradas(id: string, datos: unknown): Set<string> {
  const ids = new Set([id]);
  const recorrer = (v: unknown) => {
    if (typeof v !== "object" || v === null) return;
    for (const [k, x] of Object.entries(v)) {
      if (typeof x === "string" && /Id$/.test(k)) ids.add(x.split(":")[0]);
      else recorrer(x);
    }
  };
  recorrer(datos);
  return ids;
}

const original = (a: Aceptada) => ({ id: a.id, tipo: a.tipo, datos: a.datos, hora: a.hora.getTime(), local: a.local });

/** Las fallidas (todas, o las de `ids`), lo que daría aplicarlas ahora en ese orden, y qué tocó lo mismo después. Sin guardar nada. */
export async function simularFallidas(db: Base, ids?: string[]): Promise<Simulada[]> {
  const acceso = accesoA(db);
  let { estado } = await cargarEstado(acceso);
  const elegidas = (estado.fallidas ?? []).filter((f) => !ids || ids.includes(f.id));
  if (elegidas.length === 0) return [];
  const guardadas = new Map((await acceso.aceptadasPorId(elegidas.map((f) => f.id))).map((a) => [a.id, a]));
  const posteriores = await acceso.aceptadasDesde(Math.min(...elegidas.map((f) => f.seq)));
  return elegidas.map((f) => {
    const a = guardadas.get(f.id);
    const r = a ? aplicarGuardado(estado, original(a)) : { ok: false as const, motivo: "La acción ya no está guardada." };
    if (r.ok) estado = { ...r.estado, ahora: estado.ahora };
    const propias = a ? nombradas(a.id, a.datos) : new Set<string>();
    const tocadas = posteriores
      .filter((p) => p.seq > f.seq && p.id !== f.id && [...nombradas(p.id, p.datos)].some((x) => propias.has(x)))
      .map((p) => ({ id: p.id, seq: p.seq, tipo: p.tipo }));
    return { ...f, aplicaria: r.ok, motivoAhora: r.ok ? null : r.motivo, tocadas };
  });
}

/**
 * Reaplica las fallidas `ids`, en ese orden, con el candado del negocio. Cada
 * una que entra se guarda al final del log como acción del sistema y sale de
 * `fallidas`; la que todavía no entra no se guarda. Repetirlo no duplica nada.
 */
export async function reaplicarFallidas(db: Base, ids: string[]): Promise<Reaplicada[]> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(${CANDADO})`);
    const acceso = accesoA(tx);
    const sistema = await acceso.contextoDelSistema();
    let { estado } = await cargarEstado(acceso);
    const guardadas = new Map((await acceso.aceptadasPorId(ids)).map((a) => [a.id, a]));
    const resultados: Reaplicada[] = [];
    for (const id of ids) {
      const nuevoId = idReaplicada(id);
      const ya = await acceso.accionPorId(sistema, nuevoId);
      if (ya) {
        const suya = ya.aceptada && ya.tipo === REAPLICAR_FALLIDA && ya.usuarioId === USUARIO_SISTEMA;
        resultados.push({ id, nuevoId, resultado: suya ? "yaAplicada" : "falla", motivo: suya ? null : "Ese id ya lo usa otra acción." });
        continue;
      }
      const a = guardadas.get(id);
      if (!a || !(estado.fallidas ?? []).some((f) => f.id === id)) {
        resultados.push({ id, nuevoId, resultado: "noEsFallida", motivo: null });
        continue;
      }
      const r = aplicarGuardado(estado, original(a));
      if (!r.ok) {
        resultados.push({ id, nuevoId, resultado: "falla", motivo: r.motivo });
        continue;
      }
      const datos: DatosReaplicada = { id: a.id, tipo: a.tipo, datos: a.datos, hora: a.hora.getTime() };
      await acceso.guardarAccion(sistema, { id: nuevoId, tipo: REAPLICAR_FALLIDA, datos, hora: new Date(), local: a.local as LocalId | null });
      const fallidas = (estado.fallidas ?? []).filter((f) => f.id !== id);
      estado = { ...r.estado, ahora: estado.ahora, fallidas } satisfies Estado;
      if (fallidas.length === 0) delete estado.fallidas;
      resultados.push({ id, nuevoId, resultado: "aplicada", motivo: null });
    }
    return resultados;
  });
}
