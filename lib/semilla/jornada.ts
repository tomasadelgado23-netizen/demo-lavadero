import { DIA, MINUTO } from "../formato";
import { AGENDA_INICIAL, CATALOGO_INICIAL, precioCon } from "../negocio";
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

/** Cuántos lugares quedan en un turno de un local, sin contar los autos que se están armando. */
export type Libres = (local: LocalId, dia: number, minutos: number) => number;
/** La semilla arranca con la agenda de arranque y sin reservas. */
const conAgendaInicial: Libres = (_local, _dia, minutos) =>
  minutos >= AGENDA_INICIAL.abre * 60 && minutos < AGENDA_INICIAL.cierra * 60 ? AGENDA_INICIAL.cupo : 0;

/**
 * Un día de trabajo con los clientes habituales, hasta el momento `hasta`. Cada
 * auto entra en su turno si hay lugar; si no, en el próximo turno libre de ese
 * día, y si no hay ninguno antes de `hasta`, ese día no viene (T9).
 */
export function crearDia(dia: number, cantidad: number, clientes: Cliente[], hasta: number, libres = conAgendaInicial): Lavado[] {
  const azar = crearAzar(dia / DIA);
  const puestos = new Map<string, number>();
  /** El momento en que entra al local, o `null` si ese día no hay lugar. */
  const ubicar = (local: LocalId, minutos: number) => {
    for (let h = Math.floor(minutos / 60); h < 24; h++) {
      const turno = `${local}-${h}`;
      if (libres(local, dia, h * 60) - (puestos.get(turno) ?? 0) <= 0) continue;
      const entro = dia + (h === Math.floor(minutos / 60) ? minutos : h * 60 + (minutos % 60)) * MINUTO;
      if (entro > hasta) return null;
      puestos.set(turno, (puestos.get(turno) ?? 0) + 1);
      return entro;
    }
    return null;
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
      const entro = ubicar(local, Math.round(9 * 60 + i * 20.5));
      if (entro === null) return [];
      const terminado = entro + demora <= hasta ? entro + demora : null;
      return [{
        id: `d${dia / DIA}-${i}`,
        clienteId: c.id,
        patente: c.autos[(dia / DIA + i) % c.autos.length],
        local,
        servicio,
        extras,
        importe: precioCon(CATALOGO_INICIAL, servicio, extras, null),
        entro,
        listo: terminado,
        cobro: cobroDe(terminado, hasta, alCobrar),
      }];
    });
}

/** El día `dia` y el mismo de la semana anterior, para poder comparar. `libres`: el lugar de cada turno. */
export const crearJornada = (dia: number, clientes: Cliente[], libres?: Libres): Lavado[] => [
  ...crearDia(dia - 7 * DIA, AUTOS_SEMANA_PASADA, clientes, dia, libres),
  ...crearDia(dia, AUTOS_HOY, clientes, dia + HORA_INICIO * MINUTO, libres),
];
