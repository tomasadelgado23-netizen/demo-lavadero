import { DIA, MINUTO } from "./formato";
import { CATALOGO_INICIAL, CUENTAS_INICIALES, precioCon } from "./negocio";
import { PREFIJO_EJEMPLO } from "./telefono";
import type { Cliente, Estado, ExtraId, Gasto, Lavado, MedioId, ServicioId } from "./tipos";

/** La demo arranca a las 17:30: hay autos hechos y autos adentro. */
export const HORA_INICIO = 17 * 60 + 30;
const AUTOS_HOY = 25;
const AUTOS_SEMANA_PASADA = 21;
const DORMIDOS = 12;
const INTERMEDIOS = 3;
/** Con dos autos ("el de la mujer y el de él"): uno que no viene y dos habituales. */
const CON_DOS_AUTOS = [2, 20, 30];
/** Hicieron premium hace 48 a 56 días: al pasar 15 días se les vence la cera. */
const PREMIUM_POR_VENCER = [4, 5, 6];

const NOMBRES = [
  "Marta Quiroga", "Raúl Ledesma", "Silvia Bustos", "Jorge Peralta", "Nora Cabrera", "Hugo Maldonado",
  "Carla Ferreyra", "Daniel Oviedo", "Paula Arias", "Oscar Villagra", "Lucía Moyano", "Sergio Toledo",
  "Analía Farías", "Martín Godoy", "Vanina Luna", "Gustavo Heredia", "Romina Sosa", "Pablo Juárez",
  "Cecilia Roldán", "Ariel Montenegro", "Julieta Brizuela", "Walter Ceballos", "Mónica Altamirano", "Diego Zárate",
  "Florencia Nieto", "Ramiro Carranza", "Beatriz Olmos", "Iván Barrera", "Claudia Vera", "Nicolás Pereyra",
  "Estela Guzmán", "Facundo Ríos", "Miriam Castro", "Leandro Páez", "Gabriela Torres", "Emilio Funes",
  "Sandra Molina", "Tomás Aguirre", "Verónica Suárez", "Rubén Acosta",
];

/** Azar repetible: la misma semilla da siempre los mismos datos. */
function crearAzar(semilla: number) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Notas de ejemplo, del tipo de las que anota un lavadero. */
const NOTAS = ["Sin siliconas", "No tocar el baúl", "Dejar la llave en el cajón", "Sin perfume adentro"];

function elegirServicio(azar: number): ServicioId {
  if (azar < 0.55) return "tradicional";
  if (azar < 0.7) return "intermedio";
  return azar < 0.92 ? "premium" : "superPremium";
}

function elegirMedio(azar: number): MedioId {
  if (azar < 0.37) return "efectivo";
  if (azar < 0.67) return "mercadoPago";
  return azar < 0.87 ? "nacion" : "bancor";
}

/** Se paga al retirar; los terminados en los últimos 45 minutos siguen por cobrar. */
const cobroDe = (listo: number | null, hasta: number, azar: number): Lavado["cobro"] =>
  listo !== null && listo <= hasta - 45 * MINUTO ? { medio: elegirMedio(azar), hora: listo } : null;

/** Gastos de ejemplo de hoy, del tipo de los de un lavadero. */
const gastosDe = (dia: number): Gasto[] => [
  { id: "gs0", local: 1, concepto: "Shampoo y cera", monto: 18500, medio: "efectivo", categoria: "insumos", hora: dia + 9 * 60 * MINUTO },
  { id: "gs1", local: 1, concepto: "Viandas del personal", monto: 12000, medio: "efectivo", categoria: "personal", hora: dia + 13 * 60 * MINUTO },
  // Pagado desde una cuenta: en la reunión se ve que no sale de la caja.
  { id: "gs2", local: 2, concepto: "Paños de microfibra", monto: 9500, medio: "mercadoPago", categoria: "insumos", hora: dia + 11 * 60 * MINUTO },
];

function elegirExtras(azar: number): ExtraId[] {
  if (azar < 0.08) return ["matafuego"];
  if (azar < 0.12) return ["motor"];
  return azar < 0.14 ? ["chasis"] : [];
}

/** Un día de trabajo con los clientes habituales, hasta el momento `hasta`. */
function crearDia(dia: number, cantidad: number, clientes: Cliente[], hasta: number): Lavado[] {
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
        local: i % 5 < 3 ? 1 : 2,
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

export function crearSemilla(hoy: number): Estado {
  const azar = crearAzar(7);
  const letra = () => "ABCDEFGHJKLMNPRSTVWXYZ"[Math.floor(azar() * 22)];
  const numeros = () => String(Math.floor(azar() * 900) + 100);

  const clientes: Cliente[] = NOMBRES.map((nombre, i) => ({
    id: `c${i}`,
    nombre,
    autos: [
      i % 4 === 0 ? `${"KLMNOP"[i % 6]}${letra()}${letra()}${numeros()}` : `A${"BCDEFG"[i % 6]}${numeros()}${letra()}${letra()}`,
      // "AH" no lo usa ninguna primera patente y el número es único: no se repiten.
      ...(CON_DOS_AUTOS.includes(i) ? [`AH${100 + i}${letra()}${letra()}`] : []),
    ],
    telefono: `${PREFIJO_EJEMPLO}${String(i + 1).padStart(3, "0")}`,
    habitual: i >= DORMIDOS + INTERMEDIOS,
    sinPromos: false,
    descuento: null,
    promoEn: null,
    nota: i % 6 === 5 ? NOTAS[Math.floor(i / 6) % NOTAS.length] : null,
  }));

  const viejos: Lavado[] = clientes.slice(0, DORMIDOS + INTERMEDIOS).map((c, i) => {
    const dias = i < DORMIDOS ? 32 + i * 4 : 10 + (i - DORMIDOS) * 2;
    const elegido = elegirServicio(azar());
    const servicio = PREMIUM_POR_VENCER.includes(i) ? "premium" : elegido;
    const entro = hoy - dias * DIA + (10 * 60 + i * 15) * MINUTO;
    return {
      id: `v${i}`,
      clienteId: c.id,
      patente: c.autos[0],
      local: i % 2 === 0 ? 1 : 2,
      servicio,
      extras: [],
      importe: precioCon(CATALOGO_INICIAL, servicio, [], null),
      entro,
      listo: entro + 60 * MINUTO,
      cobro: { medio: elegirMedio(azar()), hora: entro + 60 * MINUTO },
    };
  });

  return {
    ahora: hoy + HORA_INICIO * MINUTO,
    secuencia: 0,
    catalogo: CATALOGO_INICIAL,
    cuentas: [...CUENTAS_INICIALES],
    clientes,
    lavados: [...viejos, ...crearJornada(hoy, clientes)],
    gastos: gastosDe(hoy),
    arqueos: [],
    chats: {},
    chatDueno: [],
    avisos: [],
    pendientes: {},
    clienteActivo: null,
  };
}
