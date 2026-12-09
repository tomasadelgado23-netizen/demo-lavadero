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
// ADVERTIR, NO BLOQUEAR. Un formato que no es ninguno de los cuatro
// conocidos se devuelve normalizado igual, con una advertencia para mostrar.
// El dueño manda: puede ser una patente extranjera, un trailer o un error
// de tipeo que él decide guardar.

export type FormatoPatente =
  | "auto_viejo" // AAA999
  | "auto_mercosur" // AA999AA
  | "moto_vieja" // 999AAA
  | "moto_mercosur" // A999AAA
  | "otro" // no encaja en ninguno: se guarda con advertencia
  | "vacia"; // no quedó nada después de normalizar

export type Patente = {
  normalizada: string;
  formato: FormatoPatente;
  /** Texto para mostrarle al dueño, o `null` si el formato es conocido. */
  advertencia: string | null;
};

/** Los formatos válidos, en el orden en que se prueban. */
const FORMATOS: ReadonlyArray<[Exclude<FormatoPatente, "otro" | "vacia">, RegExp]> = [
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

/** Normaliza y clasifica. Nunca lanza: lo raro vuelve como advertencia. */
export function analizarPatente(entrada: string): Patente {
  const normalizada = normalizarPatente(entrada);

  if (normalizada === "") {
    return { normalizada, formato: "vacia", advertencia: "La patente está vacía." };
  }

  for (const [formato, patron] of FORMATOS) {
    if (patron.test(normalizada)) {
      return { normalizada, formato, advertencia: null };
    }
  }

  return {
    normalizada,
    formato: "otro",
    advertencia:
      `"${normalizada}" no tiene formato de patente de auto ni de moto. ` +
      "Revisala; si está bien, se guarda igual.",
  };
}
