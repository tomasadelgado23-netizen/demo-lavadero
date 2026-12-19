import { aplicar, type Comando } from "@/lib/comandos";
import type { Estado, Rol } from "@/lib/tipos";

/*
 * La cola del equipo (S4), pura. Lo que se ve es el último estado del
 * servidor con los comandos propios aplicados encima, en orden. Un comando
 * sale de la cola cuando el servidor lo rechaza, o cuando llega un estado del
 * servidor que ya lo incluye (su seq): hasta entonces se sigue aplicando, así
 * no desaparece un rato de la pantalla.
 */

/** Lo que manda `GET /api/estado`: el estado de ese rol y hasta qué acción incluye. */
export type Base = { seq: number; rol: Rol; estado: Estado };
/** Lo que contesta `POST /api/comandos` por cada comando. */
export type Resultado = { id: string; aceptada: boolean; motivo: string | null; seq: number };
/** `seq`: el servidor ya lo aceptó con ese número; falta que llegue un estado que lo incluya. */
export type Pendiente = { comando: Comando; seq?: number };
/** `usuario`: de quién es (S3). Lo de otro usuario nunca se manda con la sesión del que entró. */
export type Cola = { base: Base | null; pendientes: Pendiente[]; usuario: string | null };
export type Rechazo = { comando: Comando; motivo: string };
/** Lo que manda el equipo al pedir el estado: hasta qué acción tiene y de qué usuario y rol es su base. */
export type Desde = { seq: number; rol: Rol; usuario: string };

/** Cuántos comandos van en un `POST /api/comandos`: lo que sobra sale en la vuelta siguiente. */
export const MAX_LOTE = 100;

export const colaVacia = (usuario: string | null = null): Cola => ({ base: null, pendientes: [], usuario });

export const encolar = (c: Cola, comando: Comando): Cola => ({ ...c, pendientes: [...c.pendientes, { comando }] });

/** Los que el servidor todavía no confirmó, en el orden en que se hicieron: lo que hay que mandar. */
export const sinConfirmar = (c: Cola): Comando[] => c.pendientes.filter((p) => p.seq === undefined).map((p) => p.comando);

/** Lo que se ve: el estado del servidor con lo propio encima. */
export const vista = (c: Cola): Estado | null => (c.base ? c.pendientes.reduce((e, p) => aplicar(e, p.comando), c.base.estado) : null);

/** La respuesta del servidor: lo aceptado espera su estado; lo rechazado se va y se avisa. */
export function confirmar(c: Cola, resultados: Resultado[]): { cola: Cola; rechazos: Rechazo[] } {
  const porId = new Map(resultados.map((r) => [r.id, r]));
  const rechazos: Rechazo[] = [];
  const pendientes = c.pendientes.flatMap((p): Pendiente[] => {
    const r = porId.get(p.comando.id);
    if (!r) return [p];
    if (r.aceptada) return [{ ...p, seq: r.seq }];
    rechazos.push({ comando: p.comando, motivo: r.motivo ?? "No se pudo guardar." });
    return [];
  });
  return { cola: { ...c, pendientes }, rechazos };
}

/** Un lote entero que el servidor no aceptó (400/403): se saca para no trabar la cola. */
export function rechazarLote(c: Cola, lote: Comando[], motivo: string): { cola: Cola; rechazos: Rechazo[] } {
  const ids = new Set(lote.map((x) => x.id));
  return {
    cola: { ...c, pendientes: c.pendientes.filter((p) => !ids.has(p.comando.id)) },
    rechazos: lote.map((comando) => ({ comando, motivo })),
  };
}

/** De dónde pedir lo nuevo: `null` (todo) si no hay base o no se sabe de quién es. */
export const desdeDe = (c: Cola): Desde | null => (c.base && c.usuario ? { seq: c.base.seq, rol: c.base.rol, usuario: c.usuario } : null);

/**
 * Llegó un estado del servidor: reemplaza la base y saca lo que ya incluye. Uno
 * más viejo no pisa al de ahora, salvo que sea de otro rol: la base de otro rol
 * nunca se queda (S3).
 */
export function rebasar(c: Cola, base: Base): Cola {
  if (c.base && c.base.rol === base.rol && base.seq < c.base.seq) return c;
  return { ...c, base, pendientes: c.pendientes.filter((p) => p.seq === undefined || p.seq > base.seq) };
}

/**
 * Lo que queda guardado en el equipo cuando escribe una pestaña (S4): su cola,
 * más los pendientes de otras pestañas del mismo usuario que esta nunca vio
 * (`conocidos`: los ids que pasaron por esta pestaña; si ya no están en la suya,
 * los sacó ella a propósito). Así dos pestañas sin internet no se borran lo
 * pendiente. La base es la de la pestaña que escribe.
 */
export function fusionar(guardada: Cola | null, propia: Cola, conocidos: ReadonlySet<string>): Cola {
  if (!guardada || guardada.usuario !== propia.usuario) return propia;
  const ajenos = guardada.pendientes.filter((p) => !conocidos.has(p.comando.id));
  return { ...propia, pendientes: [...propia.pendientes, ...ajenos] };
}
