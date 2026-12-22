import { DIA, MINUTO } from "../formato";
import { CATALOGO_INICIAL, HORARIO_INICIAL, LUGARES_INICIAL, precioCon } from "../negocio";
import type { Cliente, Lavado, LocalId } from "../tipos";
import { crearAzar, elegirExtras, elegirMedio, elegirServicio } from "./azar";
import { cuentaDe, modeloDe } from "./datos";

/** La demo arranca a las 17:30: hay autos hechos y autos adentro. */
export const HORA_INICIO = 17 * 60 + 30;
const AUTOS_HOY = 25;
const AUTOS_SEMANA_PASADA = 21;

/** Se paga al retirar; los terminados en los últimos 45 minutos siguen por cobrar. Las transferencias dicen a qué cuenta entraron. */
function cobroDe(listo: number | null, hasta: number, azar: number, n: number): Lavado["cobro"] {
  if (listo === null || listo > hasta - 45 * MINUTO) return null;
  const medio = elegirMedio(azar);
  return medio === "transferencia" ? { medio, hora: listo, cuenta: cuentaDe(n) } : { medio, hora: listo };
}

const CUARTO = 15 * MINUTO;
/** Cuántos de los que siguen adentro ya pasaron a secado, por local: menos que su cupo. */
const EN_SECADO = 2;
/** Un auto pasa a secado a la media hora de empezar a lavarse. */
const A_SECADO = 30 * MINUTO;

/**
 * Cada habitual va siempre a su local, tres de cada cinco al 1: el seguimiento
 * de cada local mide su ritmo con lo que lava ahí (S32), y uno que repartiera
 * sus visitas al azar "se atrasaría" en el local que le tocó menos.
 */
const localDelHabitual = (c: Cliente): LocalId => (Number(c.id.slice(1)) % 5 < 3 ? 1 : 2);

/** El horario y los lugares de un local ese día (S13). */
export type Capacidad = (local: LocalId) => { abre: number; cierra: number; lugares: number };
const deArranque: Capacidad = () => ({ ...HORARIO_INICIAL, lugares: LUGARES_INICIAL });

/**
 * Un día de trabajo con los clientes habituales, hasta el momento `hasta`. Cada
 * auto llega a su hora (si es antes de abrir, al abrir) y entra si hay lugar;
 * si no, cuando se libera el primero. Si eso pasa después de `hasta` o del
 * cierre, ese día no viene. Así nunca hay más autos lavándose que lugares.
 */
export function crearDia(dia: number, cantidad: number, clientes: Cliente[], hasta: number, capacidad = deArranque): Lavado[] {
  const azar = crearAzar(dia / DIA);
  const secando: Record<LocalId, number> = { 1: 0, 2: 0 };
  /**
   * Los que siguen adentro: dos por local ya pasaron a secado, y casi todos
   * dijeron a qué hora lo retiran (redondeado al cuarto de hora). Uno de cada
   * cuatro pidió una hora que ya pasó: está atrasado. Uno de cada cuatro no dijo.
   */
  const enProceso = (local: LocalId, entro: number, demora: number, i: number): Partial<Lavado> => {
    const secado = entro + A_SECADO <= hasta && secando[local] < EN_SECADO ? { secado: entro + A_SECADO } : {};
    if (secado.secado) secando[local]++;
    if (i % 4 === 3) return secado;
    const salida = i % 4 === 0 ? Math.floor(hasta / CUARTO) * CUARTO - CUARTO : Math.ceil((entro + demora) / CUARTO) * CUARTO + (i % 4) * CUARTO;
    return { ...secado, salida };
  };
  /** Cuándo deja su lugar cada auto que entró, por local. */
  const salen: Record<LocalId, number[]> = { 1: [], 2: [] };
  /** El momento en que entra al local, o `null` si ese día no hay lugar. */
  const ubicar = (local: LocalId, minutos: number, demora: number) => {
    const { abre, cierra, lugares } = capacidad(local);
    let entro = dia + (minutos < abre * 60 ? abre * 60 + (minutos % 60) : minutos) * MINUTO;
    const adentro = salen[local].filter((s) => s > entro).sort((a, b) => a - b);
    if (adentro.length >= lugares) entro = adentro[adentro.length - lugares];
    if (entro > hasta || entro >= dia + cierra * 60 * MINUTO) return null;
    salen[local].push(entro + demora);
    return entro;
  };
  return clientes
    .filter((c) => c.habitual)
    .map((c) => ({ c, orden: azar() }))
    .sort((a, b) => a.orden - b.orden)
    .slice(0, cantidad)
    .flatMap(({ c }, i) => {
      const servicio = elegirServicio(azar());
      const extras = elegirExtras(azar());
      const demora = (60 + Math.floor(azar() * 10)) * MINUTO;
      const alCobrar = azar();
      const local = localDelHabitual(c);
      const entro = ubicar(local, Math.round(9 * 60 + i * 20.5), demora);
      if (entro === null) return [];
      const terminado = entro + demora <= hasta ? entro + demora : null;
      const patente = c.autos[(dia / DIA + i) % c.autos.length];
      return [{
        id: `d${dia / DIA}-${i}`,
        clienteId: c.id,
        patente,
        local,
        servicio,
        extras,
        importe: precioCon(CATALOGO_INICIAL, servicio, extras, null),
        entro,
        modelo: modeloDe(patente),
        // Secar es obligatorio (reunión en Alvear): el que ya terminó pasó por secado.
        ...(terminado === null ? enProceso(local, entro, demora, i) : { secado: entro + A_SECADO }),
        listo: terminado,
        cobro: cobroDe(terminado, hasta, alCobrar, i),
      }];
    });
}

/** El día `dia` y el mismo de la semana anterior, para poder comparar. */
export const crearJornada = (dia: number, clientes: Cliente[], capacidad?: Capacidad): Lavado[] => [
  ...crearDia(dia - 7 * DIA, AUTOS_SEMANA_PASADA, clientes, dia, capacidad),
  ...crearDia(dia, AUTOS_HOY, clientes, dia + HORA_INICIO * MINUTO, capacidad),
];
