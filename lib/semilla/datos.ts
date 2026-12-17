import type { LocalId } from "../tipos";

/**
 * Los que no son habituales: hace cuántos días vino cada vez (la última,
 * primero) y hace cuántos le llegó el recordatorio del seguimiento. Con los
 * plazos de arranque (una visita: 14 días; recontactar: 15 más; perdido: 90),
 * hoy quedan así: 0 a 3 para recontactar (el aviso ya está), 4 a 6 al día con
 * un premium que vence al pasar 15 días, 7 y 8 recordados, 9 con una sola
 * visita, 10 y 11 perdidos, y 12 a 14 recordados que volvieron: son los que
 * dan el resultado del mes.
 */
export const NO_HABITUALES: { visitas: number[]; recordado?: number }[] = [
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
export const localDe = (i: number): LocalId => (i % 2 === 0 ? 1 : 2);
/** Los 0 a 3 ya tienen el aviso para recontactar: dos en cada local. */
export const PARA_RECONTACTAR = [0, 1, 2, 3];
/** Con dos autos ("el de la mujer y el de él"): uno que no viene y dos habituales. */
export const CON_DOS_AUTOS = [2, 20, 30];
/**
 * Un habitual con su segundo auto en detailing desde hace dos días (reunión
 * 16/12, S3). El auto se le suma después de armar la historia: así la historia
 * no cambia.
 */
export const EN_DETAILING = { cliente: 25, patente: "AH125DT", dias: 2 } as const;
/** Su última visita fue un premium, hace 48 a 56 días: al pasar 15 días se les vence la cera. */
export const PREMIUM_POR_VENCER = [4, 5, 6];

export const NOMBRES = [
  "Marta Quiroga", "Raúl Ledesma", "Silvia Bustos", "Jorge Peralta", "Nora Cabrera", "Hugo Maldonado",
  "Carla Ferreyra", "Daniel Oviedo", "Paula Arias", "Oscar Villagra", "Lucía Moyano", "Sergio Toledo",
  "Analía Farías", "Martín Godoy", "Vanina Luna", "Gustavo Heredia", "Romina Sosa", "Pablo Juárez",
  "Cecilia Roldán", "Ariel Montenegro", "Julieta Brizuela", "Walter Ceballos", "Mónica Altamirano", "Diego Zárate",
  "Florencia Nieto", "Ramiro Carranza", "Beatriz Olmos", "Iván Barrera", "Claudia Vera", "Nicolás Pereyra",
  "Estela Guzmán", "Facundo Ríos", "Miriam Castro", "Leandro Páez", "Gabriela Torres", "Emilio Funes",
  "Sandra Molina", "Tomás Aguirre", "Verónica Suárez", "Rubén Acosta",
];

/** Notas de ejemplo, del tipo de las que anota un lavadero. */
export const NOTAS = ["Sin siliconas", "No tocar el baúl", "Dejar la llave en el cajón", "Sin perfume adentro"];

/** Modelos de ejemplo, de los que más se ven en Córdoba: el equipo reconoce los autos así (reunión 16/12, S6). */
export const MODELOS = [
  "Gol Trend", "Mobi", "Corolla", "Onix", "Cronos", "208", "Etios", "Hilux", "Ranger", "Sandero",
  "Clio", "Fiesta", "Ka", "Focus", "Suran", "Amarok", "Kangoo", "Partner", "Cruze", "Tracker",
  "EcoSport", "Palio", "Argo", "Corsa", "Polo", "Vento", "Yaris", "Duster", "Logan", "Citroën C3",
];
/**
 * Cada patente es siempre el mismo modelo. Tolera una patente que falte: una
 * semilla armada con un «hoy» que no es medianoche elige autos que no existen.
 */
export const modeloDe = (patente: string | undefined) =>
  MODELOS[[...(patente ?? "")].reduce((t, c) => t + c.charCodeAt(0), 0) % MODELOS.length];
/** Las transferencias de ejemplo entran una a cada cuenta, alternadas (S7). */
export const cuentaDe = (n: number) => (n % 2 === 0 ? "Santander" : "Mercado Pago");
