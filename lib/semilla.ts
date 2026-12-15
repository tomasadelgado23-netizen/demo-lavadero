import { DIA, MINUTO } from "./formato";
import { AVISO_LISTO_ORIGINAL, CATALOGO_INICIAL, DIAS_CERA, LOCALES, SEGUIMIENTO_INICIAL, precioCon } from "./negocio";
import { PREFIJO_EJEMPLO } from "./telefono";
import { recordatorio } from "./mensajes";
import { seguimientoDe, textoDelAviso } from "./seguimiento";
import type { Aviso, Cliente, Contacto, DatosLocal, Estado, ExtraId, Gasto, Lavado, LocalDelGasto, LocalId, MedioId, ServicioId } from "./tipos";

/** La demo arranca a las 17:30: hay autos hechos y autos adentro. */
export const HORA_INICIO = 17 * 60 + 30;
const AUTOS_HOY = 25;
const AUTOS_SEMANA_PASADA = 21;
/**
 * Los que no son habituales: hace cuántos días vino cada vez (la última,
 * primero) y hace cuántos le llegó el recordatorio del seguimiento. Con los
 * plazos de arranque (una visita: 14 días; recontactar: 15 más; perdido: 90),
 * hoy quedan así: 0 a 3 para recontactar (el aviso ya está), 4 a 6 al día con
 * un premium que vence al pasar 15 días, 7 y 8 recordados, 9 con una sola
 * visita, 10 y 11 perdidos, y 12 a 14 recordados que volvieron: son los que
 * dan el resultado del mes.
 */
const NO_HABITUALES: { visitas: number[]; recordado?: number }[] = [
  { visitas: [35, 50, 65, 80], recordado: 19 },
  { visitas: [42, 62, 82], recordado: 21 },
  { visitas: [48, 73, 98], recordado: 22 },
  { visitas: [50, 80, 110], recordado: 19 },
  { visitas: [48, 108] },
  { visitas: [52, 112] },
  { visitas: [56, 116] },
  { visitas: [20, 34, 48], recordado: 5 },
  { visitas: [26, 47, 68], recordado: 4 },
  { visitas: [10] },
  { visitas: [100, 130, 160] },
  { visitas: [120] },
  { visitas: [6, 20, 30], recordado: 7 },
  { visitas: [8, 24, 34], recordado: 9 },
  { visitas: [12, 40, 60], recordado: 15 },
];
/** Cada no habitual va siempre al mismo local: los pares al 1 (Marta, la 0), los impares al 2. */
const localDe = (i: number): LocalId => (i % 2 === 0 ? 1 : 2);
/** Los 0 a 3 ya tienen el aviso para recontactar: dos en cada local. */
const PARA_RECONTACTAR = [0, 1, 2, 3];
/** Con dos autos ("el de la mujer y el de él"): uno que no viene y dos habituales. */
const CON_DOS_AUTOS = [2, 20, 30];
/** Su última visita fue un premium, hace 48 a 56 días: al pasar 15 días se les vence la cera. */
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
  if (azar < 0.67) return "transferencia";
  return azar < 0.87 ? "debito" : "credito";
}

/** Se paga al retirar; los terminados en los últimos 45 minutos siguen por cobrar. */
const cobroDe = (listo: number | null, hasta: number, azar: number): Lavado["cobro"] =>
  listo !== null && listo <= hasta - 45 * MINUTO ? { medio: elegirMedio(azar), hora: listo } : null;

/** Gastos de ejemplo de hoy, del tipo de los de un lavadero. */
const gastosDe = (dia: number): Gasto[] => [
  { id: "gs0", local: 1, concepto: "Shampoo y cera", monto: 18500, medio: "efectivo", categoria: "insumos", hora: dia + 9 * 60 * MINUTO },
  { id: "gs1", local: 1, concepto: "Viandas del personal", monto: 12000, medio: "efectivo", categoria: "personal", hora: dia + 13 * 60 * MINUTO },
  // Pagado por transferencia: en la reunión se ve que no sale de la caja.
  { id: "gs2", local: 2, concepto: "Paños de microfibra", monto: 9500, medio: "transferencia", categoria: "insumos", hora: dia + 11 * 60 * MINUTO },
];

function elegirExtras(azar: number): ExtraId[] {
  if (azar < 0.08) return ["matafuego"];
  if (azar < 0.12) return ["motor"];
  return azar < 0.14 ? ["chasis"] : [];
}

/**
 * Cada habitual va siempre a su local, tres de cada cinco al 1: el seguimiento
 * de cada local mide su ritmo con lo que lava ahí (S32), y uno que repartiera
 * sus visitas al azar "se atrasaría" en el local que le tocó menos.
 */
const localDelHabitual = (c: Cliente): LocalId => (Number(c.id.slice(1)) % 5 < 3 ? 1 : 2);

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

/** Días cerrados antes de hoy, para que Finanzas tenga semana y mes. Los domingos no abre. */
const DIAS_DE_HISTORIA = 30;
const abre = (dia: number) => new Date(dia).getUTCDay() !== 0;
/** El día `hoy - 7` ya lo arma `crearJornada`, para comparar con la semana pasada. */
const diasDeHistoria = (hoy: number) =>
  Array.from({ length: DIAS_DE_HISTORIA }, (_, i) => hoy - (i + 1) * DIA).filter((d) => d !== hoy - 7 * DIA && abre(d));

/** El último mes, con los habituales: autos terminados y cobrados en el día. */
const crearHistoria = (hoy: number, clientes: Cliente[]): Lavado[] =>
  diasDeHistoria(hoy).flatMap((d) => crearDia(d, 16 + ((d / DIA) % 9), clientes, d + DIA));

/**
 * Gastos de ejemplo de esos días, del orden de los de un lavadero de dos locales:
 * insumos y viandas a diario, la compra grande de productos los lunes y los
 * servicios una vez en el mes. Sin sueldos ni alquiler, como dice Finanzas.
 * Dos son conjuntos, de los dos locales (S33): el contador y la publicidad.
 */
const gastosDeHistoria = (hoy: number): Gasto[] =>
  diasDeHistoria(hoy).flatMap((d, i) => {
    const n = d / DIA;
    const a = (hora: number) => d + hora * 60 * MINUTO;
    const gasto = (k: number, local: LocalDelGasto, concepto: string, monto: number, medio: MedioId, categoria: Gasto["categoria"], hora: number): Gasto => ({
      id: `gh${n}-${k}`, local, concepto, monto, medio, categoria, hora: a(hora),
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
    habitual: i >= NO_HABITUALES.length,
    sinPromos: false,
    descuento: null,
    promoEn: null,
    nota: i % 6 === 5 ? NOTAS[Math.floor(i / 6) % NOTAS.length] : null,
  }));

  const a = (dias: number, minutos: number) => hoy - dias * DIA + minutos * MINUTO;
  const viejos: Lavado[] = NO_HABITUALES.flatMap(({ visitas }, i) =>
    visitas.map((dias, k) => {
      const elegido = elegirServicio(azar());
      // Solo los de PREMIUM_POR_VENCER terminan en un premium: si no, a otros también se les vencería la cera.
      const conCera = elegido === "premium" || elegido === "superPremium";
      const servicio = k === 0 && PREMIUM_POR_VENCER.includes(i) ? "premium" : conCera ? "intermedio" : elegido;
      const entro = a(dias, 10 * 60 + i * 15);
      return {
        id: `v${i}-${k}`,
        clienteId: clientes[i].id,
        patente: clientes[i].autos[0],
        local: localDe(i),
        servicio,
        extras: [],
        importe: precioCon(CATALOGO_INICIAL, servicio, [], null),
        entro,
        listo: entro + 60 * MINUTO,
        cobro: { medio: elegirMedio(azar()), hora: entro + 60 * MINUTO },
      } satisfies Lavado;
    }),
  );

  // Lo que ya pasó en el seguimiento: los recordatorios que salieron y los avisos que esperan al equipo.
  const recordados = NO_HABITUALES.flatMap(({ visitas, recordado }, i) => {
    if (recordado === undefined) return [];
    const anterior = visitas.find((d) => d > recordado) ?? recordado;
    return [{ cliente: clientes[i], local: localDe(i), hora: a(recordado, 11 * 60), dias: anterior - recordado }];
  });
  const enOrden = recordados.toSorted((x, y) => x.hora - y.hora);
  // Cada recordatorio salió por el WhatsApp del local al que va ese cliente.
  const actividad = (local: LocalId): Pick<DatosLocal, "contactos" | "chats"> => ({
    contactos: recordados
      .filter((r) => r.local === local)
      .map((r): Contacto => ({ clienteId: r.cliente.id, tipo: "recordatorio", hora: r.hora })),
    chats: Object.fromEntries(
      enOrden.flatMap((r, k) =>
        r.local !== local
          ? []
          : [[
              r.cliente.id,
              [{
                id: `m-${enOrden.length - k}`,
                de: "bot" as const,
                texto: recordatorio(r.cliente, SEGUIMIENTO_INICIAL.textoRecordatorio, r.dias, r.cliente.autos[0]),
                hora: r.hora,
              }],
            ]],
      ),
    ),
  });
  const locales = Object.fromEntries(LOCALES.map((local) => [local, { ...localInicial(), ...actividad(local) }])) as Record<LocalId, DatosLocal>;

  const estado: Estado = {
    ahora: hoy + HORA_INICIO * MINUTO,
    secuencia: 0,
    clientes,
    lavados: [...viejos, ...crearHistoria(hoy, clientes), ...crearJornada(hoy, clientes)],
    gastos: [...gastosDeHistoria(hoy), ...gastosDe(hoy)],
    arqueos: [],
    chatDueno: [],
    locales,
  };
  // Los avisos que ya esperan al equipo salen del mismo cálculo que los que aparecen al adelantar el reloj.
  const avisosDe = (local: LocalId): Aviso[] =>
    PARA_RECONTACTAR.filter((i) => localDe(i) === local).flatMap((i) => {
      const s = seguimientoDe(estado, local, clientes[i].id);
      return s ? [{ id: `as${i}`, clienteId: s.cliente.id, tipo: "recontactar" as const, texto: textoDelAviso("recontactar", s), hora: a(0, 9 * 60), resuelto: false }] : [];
    });
  return { ...estado, locales: { 1: { ...locales[1], avisos: avisosDe(1) }, 2: { ...locales[2], avisos: avisosDe(2) } } };
}

/** Los ajustes de arranque, iguales en los dos locales, y sin actividad. Cada local después los cambia por su lado. */
const localInicial = (): DatosLocal => ({
  catalogo: CATALOGO_INICIAL,
  avisoListo: AVISO_LISTO_ORIGINAL,
  diasCera: DIAS_CERA,
  seguimiento: SEGUIMIENTO_INICIAL,
  promos: [],
  contactos: [],
  chats: {},
  avisos: [],
  pendientes: {},
  clienteActivo: null,
});
