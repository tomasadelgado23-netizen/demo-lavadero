// ============================================================
// Patente — una sola regla para buscador, alta e importador
// ============================================================
//
// La patente se guarda normalizada (SPEC §7.5): mayúsculas, sin espacios,
// guiones ni puntos. Es la clave con la que el dueño encuentra el historial,
// así que si dos lugares normalizaran distinto, "AB 123 CD" y "AB123CD"
// serían dos autos y el historial quedaría partido. Por eso la regla vive
// acá, en una función pura sin imports, y todo lo demás la llama.
//
// BLOQUEAR, NO ADVERTIR (revisión del 14/12, S1). Solo entran las
// patentes argentinas, viejas y Mercosur: de auto o camioneta (AAA 000 y
// AA 000 AA) y de moto (000 AAA y A 000 AAA, desde el 31/12).
// Lo demás ("Q 7", "1234567" o una de afuera) no se carga.

export type FormatoPatente =
  | "auto_viejo" // AAA999
  | "auto_mercosur" // AA999AA
  | "moto_vieja" // 999AAA
  | "moto_mercosur" // A999AAA
  | "invalida" // no encaja en ninguno: no se carga
  | "vacia"; // no quedó nada después de normalizar

export type Patente = {
  normalizada: string;
  formato: FormatoPatente;
  /** Texto para mostrarle al encargado, o `null` si se puede cargar. */
  error: string | null;
};

export const ERROR_PATENTE = "Revisá la patente. Auto o camioneta: AAA 000 o AA 000 AA. Moto: 000 AAA o A 000 AAA.";

/** Los formatos válidos, en el orden en que se prueban. */
const FORMATOS: ReadonlyArray<[Exclude<FormatoPatente, "invalida" | "vacia">, RegExp]> = [
  ["auto_viejo", /^[A-Z]{3}\d{3}$/],
  ["auto_mercosur", /^[A-Z]{2}\d{3}[A-Z]{2}$/],
  ["moto_vieja", /^\d{3}[A-Z]{3}$/],
  ["moto_mercosur", /^[A-Z]\d{3}[A-Z]{3}$/],
];

/** Separadores que se descartan: cualquier espacio en blanco, guiones y puntos. */
const SEPARADORES = /[\s.-]+/g;

/** `" ab 123 cd "` → `"AB123CD"`. Para el buscador alcanza con esto. */
export function normalizarPatente(entrada: string): string {
  return entrada.replace(SEPARADORES, "").toUpperCase();
}

/** Normaliza y clasifica. Nunca lanza: lo que no se puede cargar vuelve con `error`. */
export function analizarPatente(entrada: string): Patente {
  const normalizada = normalizarPatente(entrada);

  if (normalizada === "") {
    return { normalizada, formato: "vacia", error: "Falta la patente." };
  }

  for (const [formato, patron] of FORMATOS) {
    if (patron.test(normalizada)) {
      return { normalizada, formato, error: null };
    }
  }

  return { normalizada, formato: "invalida", error: ERROR_PATENTE };
}
