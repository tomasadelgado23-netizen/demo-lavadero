import { LOCALES } from "./negocio";
import type { Claves, Estado, LocalId, Rol } from "./tipos";

/*
 * Quién entra y qué ve (reunión 16/12, S10). OJO: es protección de demo, no
 * seguridad real. Las claves y los datos viven en el navegador y cualquiera
 * puede leerlos; para producción hace falta un servidor con login.
 */

export type Seccion = "mostrador" | "detailing" | "avisos" | "clientes" | "caja" | "finanzas" | "ajustes";
const SECCIONES: readonly Seccion[] = ["mostrador", "detailing", "avisos", "clientes", "caja", "finanzas", "ajustes"];

export const CLAVES_DEMO: Claves = { dueno: "1234", 1: "1111", 2: "2222" };
/** El orden en que se muestran y se validan las claves. */
export const ROLES: readonly Rol[] = ["dueno", ...LOCALES];
export const nombreRol = (rol: Rol) => (rol === "dueno" ? "Dueño" : `Encargado del Local ${rol}`);

export const CLAVE_INCORRECTA = "Clave incorrecta.";
export const CLAVE_INVALIDA = "La clave va con 4 a 6 números.";
export const CLAVE_REPETIDA = "Tiene que ser distinta de las otras dos.";

export const clavesDe = (e: Estado): Claves => e.claves ?? CLAVES_DEMO;

/**
 * Lo que muestra la pantalla de entrar para que la demo no se trabe: las claves
 * de la demo mientras nadie las cambió. Cuando el dueño las cambia, no se
 * muestran más: si no, un encargado leería la del dueño.
 */
export const pistaDeClaves = (e: Estado): Claves | null => (e.claves ? null : CLAVES_DEMO);

export type ResultadoEntrar = { ok: true; rol: Rol } | { ok: false; error: string };

/** La clave dice quién entra. */
export function entrar(e: Estado, clave: string): ResultadoEntrar {
  const claves = clavesDe(e);
  const rol = ROLES.find((r) => claves[r] === clave);
  return rol === undefined ? { ok: false, error: CLAVE_INCORRECTA } : { ok: true, rol };
}

/** Finanzas y Ajustes son del dueño; lo demás, de cualquiera. */
export const puedeVer = (rol: Rol, seccion: Seccion) => rol === "dueno" || (seccion !== "finanzas" && seccion !== "ajustes");

/** El dueño ve los dos locales; el encargado, solo el suyo. */
export const localesDe = (rol: Rol): readonly LocalId[] => (rol === "dueno" ? LOCALES : [rol]);

/** La sección que se muestra: lo que el rol no ve (Finanzas y Ajustes para el encargado) vuelve a Inicio. */
export const vistaQueVe = (rol: Rol, vista: Seccion): Seccion => (puedeVer(rol, vista) ? vista : "mostrador");

/** Las secciones que van en el menú de cada rol (la barra lateral y las del celular). */
export const seccionesDelMenu = (rol: Rol): Seccion[] => SECCIONES.filter((s) => puedeVer(rol, s));

/** «Cambiar de local» solo aparece si hay más de un local para ver: el encargado queda en el suyo. */
export const puedeCambiarLocal = (rol: Rol) => localesDe(rol).length > 1;

/** El encargado no ve el resumen del dueño: sin «Ver en Finanzas», queda solo el aviso de simulado. */
export const novedadParaRol = <N extends { persona?: "cliente" | "dueno" }>(rol: Rol, novedad: N | null): N | null =>
  novedad?.persona === "dueno" && !puedeVer(rol, "finanzas") ? { ...novedad, persona: "cliente" } : novedad;

/** El local que se muestra: el encargado siempre el suyo; el dueño, el que eligió (`null`: todavía no eligió). */
export const localQueVe = (rol: Rol, elegido: LocalId | null): LocalId | null => (rol === "dueno" ? elegido : rol);

export type ResultadoClaves = { ok: true; estado: Estado } | { ok: false; errores: Partial<Record<Rol, string>> };

/** El dueño cambia las tres claves: de 4 a 6 números y todas distintas. */
export function editarClaves(e: Estado, nuevas: Claves): ResultadoClaves {
  const claves = Object.fromEntries(ROLES.map((r) => [r, nuevas[r].trim()])) as Claves;
  const errores: Partial<Record<Rol, string>> = {};
  ROLES.forEach((r, i) => {
    if (!/^[0-9]{4,6}$/.test(claves[r])) errores[r] = CLAVE_INVALIDA;
    else if (ROLES.slice(0, i).some((antes) => claves[antes] === claves[r])) errores[r] = CLAVE_REPETIDA;
  });
  return Object.keys(errores).length > 0 ? { ok: false, errores } : { ok: true, estado: { ...e, claves } };
}

/** El rol va en la pestaña (sessionStorage), como el estado de la demo. */
export const CLAVE_ACCESO = "demo-lavadero:acceso";

/** Lo guardado, si es un rol; si no, `null`: hay que volver a entrar. */
export const rolGuardado = (texto: string | null): Rol | null => ROLES.find((r) => String(r) === texto) ?? null;

/** Lo mínimo de `sessionStorage` que hace falta. */
export type Almacen = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** El rol guardado; si no hay, si es raro o si no se puede leer, `null`: hay que volver a entrar. */
export function leerRol(almacen: Almacen): Rol | null {
  try {
    return rolGuardado(almacen.getItem(CLAVE_ACCESO));
  } catch {
    return null;
  }
}

/** Guarda el rol, o lo borra con `null` (salir). */
export function escribirRol(almacen: Almacen, rol: Rol | null) {
  try {
    if (rol === null) almacen.removeItem(CLAVE_ACCESO);
    else almacen.setItem(CLAVE_ACCESO, String(rol));
  } catch {
    // Sin permiso: se acuerda mientras la página esté abierta.
  }
}
