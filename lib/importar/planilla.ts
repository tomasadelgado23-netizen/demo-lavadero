import type { DatosAltaCliente } from "../acciones/alta-cliente";
import { analizarPatente } from "../patente";
import { leerModelo } from "../salida";
import { normalizarTelefono } from "../telefono";

/*
 * La planilla del cliente (S6, Q1): una hoja por día, una fila por auto, con
 * BOX, AUTO/PATENTE, NOMRE (así, sin la B), TELEFONO, EXTRA… «AUTO/PATENTE»
 * casi nunca trae la patente: modelo y a veces 3 números («FORD KA 953»).
 * Puro: las filas ya leídas, sin archivos. Los datos reales nunca entran al repo.
 */

/** Una fila de una hoja, con el encabezado de cada columna como clave. */
export type Fila = Record<string, unknown>;
export type Omitidas = { sinTelefono: number; telefonoInvalido: number };
export type Planilla = { clientes: DatosAltaCliente[]; omitidas: Omitidas };

/** «Teléfono » → «TELEFONO», « AUTO / PATENTE » → «AUTO/PATENTE». */
const clave = (encabezado: string) => encabezado.normalize("NFD").replace(/[\u0300-\u036f\s]/g, "").toUpperCase();
const COLUMNAS = { auto: ["AUTO/PATENTE"], nombre: ["NOMBRE", "NOMRE"], telefono: ["TELEFONO"] };

/**
 * Una hoja como viene del archivo (filas de celdas) → filas con su encabezado.
 * El encabezado es la primera fila con la columna del teléfono (arriba va el
 * título del día); sin ella, la hoja no es de autos (BALANCE) y no da filas.
 */
export function filasDeHoja(celdas: unknown[][]): Fila[] {
  const i = celdas.findIndex((f) => f.some((c) => typeof c === "string" && COLUMNAS.telefono.includes(clave(c))));
  if (i < 0) return [];
  const encabezado = celdas[i].map((c) => texto(c));
  return celdas.slice(i + 1).map((f) => Object.fromEntries(encabezado.flatMap((k, j) => (k ? [[k, f[j] ?? null]] : []))));
}

const texto = (v: unknown) => (v === null || v === undefined ? "" : String(v)).trim().replace(/\s+/g, " ");

function columna(fila: Fila, nombres: string[]): string {
  const k = Object.keys(fila).find((x) => nombres.includes(clave(x)));
  return k === undefined ? "" : texto(fila[k]);
}

/*
 * Solo patentes que no se confunden con un modelo: la Mercosur y la vieja
 * escrita junta (ABC123 o ABC-123). «GOL 953» es un modelo con los 3 números
 * del final de la patente, no una patente. La Mercosur no va pegada a otras
 * letras o números (sí a signos: «(AB123CD)», «AB123CD,», «GOL/AB123CD»): junta
 * (AB123CD, AB-123-CD) o con espacios (AB 123 CD, AB 123-CD), y con espacios
 * solo si empieza con A, como todas las de auto que hay: así «FORD KA 953 SE»
 * (modelo, números y versión) no se lee como la patente KA953SE.
 */
const MERCOSUR = /(?<![\p{L}\d])(?:\p{L}{2}[.-]*\d{3}[.-]*\p{L}{2}|[Aa]\p{L}[\s.-]*\d{3}[\s.-]*\p{L}{2})(?![\p{L}\d])/u;
const VIEJA = /(?<![\p{L}\d])\p{L}{3}-?\d{3}(?![\p{L}\d])/u;
/** Los signos que separan la patente del modelo: se van con ella («GOL/AB123CD» → «GOL»). */
const BORDE_ANTES = /[\s([/,;:.-]*$/u;
const BORDE_DESPUES = /^[\s)\]/,;:.-]*/u;

/** «FIAT MOBI AB 123 CD» → patente AB123CD y modelo «FIAT MOBI»; «FORD KA 953» → solo modelo. */
export function leerAuto(celda: string): { patente?: string; modelo?: string } {
  const t = texto(celda);
  const hallada = [MERCOSUR, VIEJA].map((r) => r.exec(t)).find((m) => m !== null && analizarPatente(m[0]).error === null);
  const resto = hallada ? texto(`${t.slice(0, hallada.index).replace(BORDE_ANTES, "")} ${t.slice(hallada.index + hallada[0].length).replace(BORDE_DESPUES, "")}`) : t;
  const modelo = /\p{L}/u.test(resto) ? leerModelo(resto) : null;
  return { ...(hallada ? { patente: analizarPatente(hallada[0]).normalizada } : {}), ...(modelo ? { modelo } : {}) };
}

/** El que más se repite, sin mirar mayúsculas ni espacios; en empate, el primero. Sin valores, `null`. */
function masFrecuente(valores: string[]): string | null {
  const cuenta = new Map<string, { valor: string; veces: number }>();
  for (const v of valores) {
    const k = v.toLowerCase();
    const actual = cuenta.get(k);
    cuenta.set(k, { valor: actual?.valor ?? v, veces: (actual?.veces ?? 0) + 1 });
  }
  let mejor: { valor: string; veces: number } | null = null;
  for (const c of cuenta.values()) if (!mejor || c.veces > mejor.veces) mejor = c;
  return mejor?.valor ?? null;
}

/**
 * Un cliente por teléfono, de todas las hojas, en el orden en que aparecen. El
 * nombre, la patente y el modelo: los que más se repiten para ese teléfono.
 * Las filas sin teléfono o con uno que no es celular se saltean y se cuentan;
 * las vacías (sin auto, nombre ni teléfono) no son autos y ni se cuentan.
 */
export function leerPlanilla(filas: Fila[]): Planilla {
  const porTelefono = new Map<string, { nombres: string[]; patentes: string[]; modelos: string[] }>();
  const omitidas: Omitidas = { sinTelefono: 0, telefonoInvalido: 0 };

  for (const fila of filas) {
    const auto = columna(fila, COLUMNAS.auto);
    const nombre = columna(fila, COLUMNAS.nombre);
    const escrito = columna(fila, COLUMNAS.telefono);
    if (!escrito) {
      if (auto || nombre) omitidas.sinTelefono++;
      continue;
    }
    const telefono = normalizarTelefono(escrito);
    if (!telefono) {
      omitidas.telefonoInvalido++;
      continue;
    }
    const juntos = porTelefono.get(telefono) ?? { nombres: [], patentes: [], modelos: [] };
    const { patente, modelo } = leerAuto(auto);
    if (nombre) juntos.nombres.push(nombre);
    if (patente) juntos.patentes.push(patente);
    if (modelo) juntos.modelos.push(modelo);
    porTelefono.set(telefono, juntos);
  }

  const clientes = [...porTelefono].map(([telefono, j]): DatosAltaCliente => {
    const patente = masFrecuente(j.patentes);
    const modelo = masFrecuente(j.modelos);
    return { nombre: masFrecuente(j.nombres), telefono, ...(patente ? { patente } : {}), ...(modelo ? { modelo } : {}) };
  });
  return { clientes, omitidas };
}
