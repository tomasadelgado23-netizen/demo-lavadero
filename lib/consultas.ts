import { DIA, diasEntre, inicioDelDia } from "./formato";
import { DIAS_DORMIDO, LOCALES } from "./negocio";
import { normalizarTelefono } from "./telefono";
import type { Cliente, Estado, Lavado, LocalId } from "./tipos";

/** El último lavado terminado de cada cliente. */
export function ultimosLavados(e: Estado): Map<string, Lavado> {
  const mapa = new Map<string, Lavado>();
  for (const l of e.lavados) {
    if (l.listo !== null && l.listo >= (mapa.get(l.clienteId)?.listo ?? 0)) mapa.set(l.clienteId, l);
  }
  return mapa;
}

export const ultimoLavado = (e: Estado, clienteId: string) => ultimosLavados(e).get(clienteId);

/** Los autos que se están lavando; el que entró primero, primero. */
export const enElLavadero = (e: Estado, local: LocalId) =>
  e.lavados.filter((l) => l.listo === null && l.local === local).sort((a, b) => a.entro - b.entro);

/** Los clientes con ese celular, como lo escriba el encargado. Vacío si no es un teléfono. */
export function clientesConTelefono(e: Estado, entrada: string): Cliente[] {
  const telefono = normalizarTelefono(entrada);
  return telefono ? e.clientes.filter((c) => c.telefono === telefono) : [];
}

export type Dormido = { cliente: Cliente; dias: number };

/** Los que no vienen hace más de 30 días, del que más falta al que menos. */
export function clientesDormidos(e: Estado): Dormido[] {
  const ultimos = ultimosLavados(e);
  const adentro = new Set(e.lavados.filter((l) => l.listo === null).map((l) => l.clienteId));
  return e.clientes
    .flatMap((cliente) => {
      const listo = ultimos.get(cliente.id)?.listo;
      if (!listo || adentro.has(cliente.id)) return [];
      const dias = diasEntre(listo, e.ahora);
      return dias > DIAS_DORMIDO ? [{ cliente, dias }] : [];
    })
    .sort((a, b) => b.dias - a.dias);
}

/** A quiénes se les puede mandar: ni bajas, ni promos en los últimos 30 días. */
export const destinatariosPromo = (e: Estado) =>
  clientesDormidos(e).filter(
    ({ cliente: c }) => !c.sinPromos && (c.promoEn === null || diasEntre(c.promoEn, e.ahora) > DIAS_DORMIDO),
  );

type Suma = { autos: number; total: number };
export type ResumenLocal = Suma & { local: LocalId; autosAntes: number; totalAntes: number };
export type Resumen = Omit<ResumenLocal, "local"> & { locales: ResumenLocal[] };

/**
 * Hoy contra el mismo día de la semana anterior HASTA LA MISMA HORA. Comparar
 * una tarde a medias contra un día entero daría siempre que se viene perdiendo.
 */
export function resumenDelDia(e: Estado): Resumen {
  const sumar = (desde: number, hasta: number, local: LocalId): Suma => {
    const listos = e.lavados.filter(
      (l) => l.local === local && l.listo !== null && l.listo >= desde && l.listo <= hasta,
    );
    return { autos: listos.length, total: listos.reduce((t, l) => t + l.importe, 0) };
  };
  const hoy = inicioDelDia(e.ahora);
  const locales = LOCALES.map((local) => {
    const antes = sumar(hoy - 7 * DIA, e.ahora - 7 * DIA, local);
    return { local, ...sumar(hoy, e.ahora, local), autosAntes: antes.autos, totalAntes: antes.total };
  });
  const suma = (campo: "autos" | "total" | "autosAntes" | "totalAntes") =>
    locales.reduce((t, l) => t + l[campo], 0);
  return {
    locales,
    autos: suma("autos"),
    total: suma("total"),
    autosAntes: suma("autosAntes"),
    totalAntes: suma("totalAntes"),
  };
}
