import { DIA, MINUTO } from "../formato";
import type { Cliente, Gasto, Lavado, LocalDelGasto, MedioId } from "../tipos";
import { crearDia } from "./jornada";

/** Gastos de ejemplo de hoy, del tipo de los de un lavadero. Todos del día (S8). */
export const gastosDe = (dia: number): Gasto[] => [
  { id: "gs0", local: 1, concepto: "Shampoo y cera", monto: 18500, medio: "efectivo", categoria: "insumos", tipo: "diario", hora: dia + 9 * 60 * MINUTO },
  { id: "gs1", local: 1, concepto: "Viandas del personal", monto: 12000, medio: "efectivo", categoria: "personal", tipo: "diario", hora: dia + 13 * 60 * MINUTO },
  // Pagado por transferencia: en la reunión se ve que no sale de la caja.
  { id: "gs2", local: 2, concepto: "Paños de microfibra", monto: 9500, medio: "transferencia", categoria: "insumos", tipo: "diario", hora: dia + 11 * 60 * MINUTO },
];

/** Los conceptos que son costo fijo: se pagan una vez en el mes. */
const FIJOS = ["Luz", "Agua", "Honorarios del contador"];

/** Días cerrados antes de hoy, para que Finanzas tenga semana y mes. Los domingos no abre. */
const DIAS_DE_HISTORIA = 30;
const abre = (dia: number) => new Date(dia).getUTCDay() !== 0;
/** El día `hoy - 7` ya lo arma `crearJornada`, para comparar con la semana pasada. */
const diasDeHistoria = (hoy: number) =>
  Array.from({ length: DIAS_DE_HISTORIA }, (_, i) => hoy - (i + 1) * DIA).filter((d) => d !== hoy - 7 * DIA && abre(d));

/** El último mes, con los habituales: autos terminados y cobrados en el día. */
export const crearHistoria = (hoy: number, clientes: Cliente[]): Lavado[] =>
  diasDeHistoria(hoy).flatMap((d) => crearDia(d, 16 + ((d / DIA) % 9), clientes, d + DIA));

/**
 * Gastos de ejemplo de esos días, del orden de los de un lavadero de dos locales:
 * insumos y viandas a diario, la compra grande de productos los lunes y los
 * servicios una vez en el mes. Sin sueldos ni alquiler, como dice Finanzas.
 * Dos son conjuntos, de los dos locales (S33): el contador y la publicidad.
 * Las facturas del mes (luz, agua, contador) son costos fijos; lo demás, del día (S8).
 */
export const gastosDeHistoria = (hoy: number): Gasto[] =>
  diasDeHistoria(hoy).flatMap((d, i) => {
    const n = d / DIA;
    const a = (hora: number) => d + hora * 60 * MINUTO;
    const gasto = (k: number, local: LocalDelGasto, concepto: string, monto: number, medio: MedioId, categoria: Gasto["categoria"], hora: number): Gasto => ({
      id: `gh${n}-${k}`, local, concepto, monto, medio, categoria, tipo: FIJOS.includes(concepto) ? "fijo" : "diario", hora: a(hora),
    });
    const lunes = new Date(d).getUTCDay() === 1;
    return [
      gasto(0, 1, "Viandas del personal", 12000, "efectivo", "personal", 13),
      gasto(1, 2, "Viandas del personal", 9000, "efectivo", "personal", 13),
      gasto(2, 1, "Shampoo y cera", 28000, "efectivo", "insumos", 9),
      gasto(3, 2, "Paños y esponjas", 19000, "debito", "insumos", 10),
      ...(lunes ? [gasto(4, 1, "Compra de productos", 185000, "transferencia", "insumos", 11), gasto(5, 2, "Compra de productos", 140000, "transferencia", "insumos", 11)] : []),
      ...(i === 3 ? [gasto(6, 1, "Luz", 96000, "transferencia", "servicios", 10), gasto(7, 2, "Luz", 74000, "transferencia", "servicios", 10)] : []),
      ...(i === 6 ? [gasto(8, 1, "Agua", 62000, "transferencia", "servicios", 10), gasto(9, 2, "Agua", 48000, "transferencia", "servicios", 10)] : []),
      ...(i === 8 ? [gasto(10, 1, "Arreglo de la hidrolavadora", 85000, "efectivo", "otro", 15)] : []),
      ...(i === 1 ? [gasto(11, "ambos", "Honorarios del contador", 150000, "transferencia", "servicios", 12)] : []),
      ...(i === 4 ? [gasto(12, "ambos", "Publicidad en redes", 60000, "credito", "otro", 16)] : []),
    ];
  });
