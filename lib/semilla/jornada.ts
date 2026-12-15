import { DIA, MINUTO } from "../formato";
import { CATALOGO_INICIAL, precioCon } from "../negocio";
import type { Cliente, Lavado, LocalId } from "../tipos";
import { crearAzar, elegirExtras, elegirMedio, elegirServicio } from "./azar";

/** La demo arranca a las 17:30: hay autos hechos y autos adentro. */
export const HORA_INICIO = 17 * 60 + 30;
const AUTOS_HOY = 25;
const AUTOS_SEMANA_PASADA = 21;

/** Se paga al retirar; los terminados en los últimos 45 minutos siguen por cobrar. */
const cobroDe = (listo: number | null, hasta: number, azar: number): Lavado["cobro"] =>
  listo !== null && listo <= hasta - 45 * MINUTO ? { medio: elegirMedio(azar), hora: listo } : null;

/**
 * Cada habitual va siempre a su local, tres de cada cinco al 1: el seguimiento
 * de cada local mide su ritmo con lo que lava ahí (S32), y uno que repartiera
 * sus visitas al azar "se atrasaría" en el local que le tocó menos.
 */
const localDelHabitual = (c: Cliente): LocalId => (Number(c.id.slice(1)) % 5 < 3 ? 1 : 2);

/** Un día de trabajo con los clientes habituales, hasta el momento `hasta`. */
export function crearDia(dia: number, cantidad: number, clientes: Cliente[], hasta: number): Lavado[] {
  const azar = crearAzar(dia / DIA);
  return clientes
    .filter((c) => c.habitual)
    .map((c) => ({ c, orden: azar() }))
    .sort((a, b) => a.orden - b.orden)
    .slice(0, cantidad)
    .map(({ c }, i) => {
      const servicio = elegirServicio(azar());
      const extras = elegirExtras(azar());
      const entro = dia + Math.round(9 * 60 + i * 20.5) * MINUTO;
      const listo = entro + (60 + Math.floor(azar() * 10)) * MINUTO;
      const terminado = listo <= hasta ? listo : null;
      return {
        id: `d${dia / DIA}-${i}`,
        clienteId: c.id,
        patente: c.autos[(dia / DIA + i) % c.autos.length],
        local: localDelHabitual(c),
        servicio,
        extras,
        importe: precioCon(CATALOGO_INICIAL, servicio, extras, null),
        entro,
        listo: terminado,
        cobro: cobroDe(terminado, hasta, azar()),
      };
    });
}

/** El día `dia` y el mismo de la semana anterior, para poder comparar. */
export const crearJornada = (dia: number, clientes: Cliente[]): Lavado[] => [
  ...crearDia(dia - 7 * DIA, AUTOS_SEMANA_PASADA, clientes, dia),
  ...crearDia(dia, AUTOS_HOY, clientes, dia + HORA_INICIO * MINUTO),
];
