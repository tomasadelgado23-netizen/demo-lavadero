import { arquear } from "../acciones";
import { DIA, MINUTO } from "../formato";
import type { Cliente, Estado, Gasto, Lavado, LocalDelGasto, LocalId, MedioId } from "../tipos";
import { HOY, vacio } from "./locales";

/**
 * Un día armado a mano (S6, S7), martes 8/12/2026. Datos ficticios.
 *
 * Local 1: cuatro cobrados (efectivo $30.000 + $30.000, transferencia $50.000,
 * débito $40.000) y uno terminado sin cobrar ($50.000). Gastos: shampoo $8.000
 * en efectivo y luz $20.000 por transferencia. En caja $52.000, contó $50.000:
 * faltan $2.000.
 *
 * Local 2: tres cobrados (crédito $30.000, efectivo $70.000 + $40.000) y uno que
 * entró 17:30 y sigue lavando ($30.000). Gastos: viandas $9.000 en efectivo y
 * paños $15.000 con débito. En caja $101.000, contó $101.500: sobran $500.
 *
 * De los dos: el contador, $80.000 por transferencia. El martes pasado: $120.000
 * en el Local 1 (3 autos) y $200.000 en el Local 2 (5 autos). Ayer quedó uno sin
 * cobrar en el Local 1, que no es de hoy.
 */
export const a = (h: number, m = 0, dia = HOY) => dia + (h * 60 + m) * MINUTO;

type Auto = [patente: string, local: LocalId, servicio: string, importe: number, entro: number, listo: number | null, medio: MedioId | null];

const AUTOS: Auto[] = [
  ["AE101AA", 1, "tradicional", 30000, a(9, 30), a(10), "efectivo"],
  ["AE102AA", 1, "premium", 50000, a(10, 10), a(11), "transferencia"],
  ["AE103AA", 1, "intermedio", 40000, a(11, 20), a(12), "debito"],
  ["AE104AA", 1, "tradicional", 30000, a(12, 30), a(13), "efectivo"],
  ["AE105AA", 1, "premium", 50000, a(15, 10), a(16), null],
  ["AF201BB", 2, "tradicional", 30000, a(10), a(10, 30), "credito"],
  ["AF202BB", 2, "superPremium", 70000, a(11, 30), a(12, 30), "efectivo"],
  ["AF203BB", 2, "intermedio", 40000, a(14, 20), a(15), "efectivo"],
  ["AF204BB", 2, "tradicional", 30000, a(17, 30), null, null],
];

const PASADO = HOY - 7 * DIA;
const SEMANA_PASADA: Auto[] = [
  ...[0, 1, 2].map((i): Auto => [`AG30${i}CC`, 1, "intermedio", 40000, a(10 + i, 0, PASADO), a(10 + i, 40, PASADO), "efectivo"]),
  ...[0, 1, 2, 3, 4].map((i): Auto => [`AH40${i}DD`, 2, "intermedio", 40000, a(10 + i, 0, PASADO), a(10 + i, 40, PASADO), "efectivo"]),
  ["AJ500EE", 1, "tradicional", 30000, a(18, 0, HOY - DIA), a(18, 30, HOY - DIA), "efectivo"],
];

function lavado([patente, local, servicio, importe, entro, listo, medio]: Auto): Lavado {
  // Se cobra cinco minutos después de terminar.
  const cobro = medio && listo !== null ? { medio, hora: listo + 5 * MINUTO } : null;
  return { id: `l-${patente}`, clienteId: `c-${patente}`, patente, local, servicio, extras: [], importe, entro, listo, cobro };
}

function cliente(patente: string, i: number): Cliente {
  return {
    id: `c-${patente}`, autos: [patente], telefono: `351555${String(2000 + i)}`, nombre: `Cliente ${i + 1}`,
    habitual: false, sinPromos: false, descuento: null, promoEn: null, nota: null,
  };
}

const gasto = (id: string, local: LocalDelGasto, concepto: string, monto: number, medio: MedioId, categoria: Gasto["categoria"], hora: number): Gasto =>
  ({ id, local, concepto, monto, medio, categoria, hora });

const GASTOS: Gasto[] = [
  gasto("g1", 1, "Shampoo", 8000, "efectivo", "insumos", a(9)),
  gasto("g2", 1, "Luz", 20000, "transferencia", "servicios", a(10)),
  gasto("g3", 2, "Viandas", 9000, "efectivo", "personal", a(13)),
  gasto("g4", 2, "Paños", 15000, "debito", "insumos", a(14)),
  gasto("g5", "ambos", "Contador", 80000, "transferencia", "servicios", a(12)),
];

/** El día a las 20, sin contar la caja todavía; el AF204BB sigue lavando. */
export function diaSinContar(): Estado {
  const todos = [...AUTOS, ...SEMANA_PASADA];
  return {
    ...vacio(),
    ahora: a(20),
    clientes: todos.map(([p], i) => cliente(p, i)),
    lavados: todos.map(lavado),
    gastos: GASTOS,
    arqueos: [],
    chatDueno: [],
  };
}

function contar(e: Estado, local: LocalId, contado: string, nota: string): Estado {
  const r = arquear(e, { local, contado, nota });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
}

/** El mismo día, con la caja contada: faltan $2.000 en el Local 1 y sobran $500 en el Local 2. */
export const diaArmado = (): Estado =>
  contar(contar(diaSinContar(), 1, "50.000", "faltó cambio"), 2, "101500", "vuelto de más");
