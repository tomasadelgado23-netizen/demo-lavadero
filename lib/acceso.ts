import { LOCALES, nombreDeArranque, nombreLocal } from "./negocio";
import type { Estado, LocalId, Rol } from "./tipos";

/*
 * Qué ve cada rol en la pantalla (reunión 16/12, S10). Quién es cada uno lo
 * dice la sesión (S3); lo que no puede tocar, el servidor no se lo acepta.
 */

const SECCIONES = ["mostrador", "detailing", "avisos", "clientes", "caja", "finanzas", "ajustes"] as const;
export type Seccion = (typeof SECCIONES)[number];

/** Una pestaña vieja puede recibir un rol que todavía no conoce: no se rompe, y ese rol no da nada. */
export const esRolConocido = (rol: unknown): rol is Rol => rol === "dueno" || rol === "desarrollador" || LOCALES.some((l) => l === rol);

/** El dueño y el desarrollador: los dos locales y todas las secciones. Los demás roles son el número de su local. */
export const veTodo = (rol: Rol): rol is "dueno" | "desarrollador" => rol === "dueno" || rol === "desarrollador";

/** Los roles que puede dar cada uno: el de desarrollador, solo otro desarrollador. */
export const rolesQueDa = (rol: Rol): Rol[] => (rol === "desarrollador" ? [1, 2, "dueno", "desarrollador"] : rol === "dueno" ? [1, 2, "dueno"] : []);

/**
 * Cambiarle el rol o la clave a otro usuario, o darlo de baja. A un
 * desarrollador, solo otro: el dueño lo ve en la lista y nada más. A uno con un
 * rol que no se conoce, nadie: el formulario no lo ofrece y al guardar se lo cambiaría.
 */
export const puedeEditarUsuario = (yo: Rol, otro: Rol) => veTodo(yo) && esRolConocido(otro) && (yo === "desarrollador" || otro !== "desarrollador");

/** «Encargado del Local 1»; con el nombre que le puso el dueño, «Encargado de Sucursal Alvear». */
export function nombreRol(rol: Rol, e: Pick<Estado, "locales">) {
  if (rol === "dueno") return "Dueño";
  if (rol === "desarrollador") return "Desarrollador";
  if (!esRolConocido(rol)) return "Otro rol";
  const nombre = nombreLocal(e, rol);
  return nombre === nombreDeArranque(rol) ? `Encargado del ${nombre}` : `Encargado de ${nombre}`;
}

/** Finanzas es del dueño (y del desarrollador); lo demás, de cualquiera con un rol conocido. En Ajustes, el encargado no tiene Usuarios. */
export const puedeVer = (rol: Rol, seccion: Seccion) => veTodo(rol) || (esRolConocido(rol) && seccion !== "finanzas");

/** El dueño ve los dos locales; el encargado, solo el suyo. */
export const localesDe = (rol: Rol): readonly LocalId[] => (veTodo(rol) ? LOCALES : esRolConocido(rol) ? [rol] : []);

/** La sección que se muestra: lo que el rol no ve (Finanzas para el encargado) vuelve a Inicio. */
export const vistaQueVe = (rol: Rol, vista: Seccion): Seccion => (puedeVer(rol, vista) ? vista : "mostrador");

/** Las secciones que van en el menú de cada rol (la barra lateral y las del celular). */
export const seccionesDelMenu = (rol: Rol): Seccion[] => SECCIONES.filter((s) => puedeVer(rol, s));

/** «Cambiar de local» solo aparece si hay más de un local para ver: el encargado queda en el suyo. */
export const puedeCambiarLocal = (rol: Rol) => localesDe(rol).length > 1;

/** El local que se muestra: el encargado siempre el suyo; el dueño, el que eligió (`null`: todavía no eligió). */
export const localQueVe = (rol: Rol, elegido: LocalId | null): LocalId | null => (veTodo(rol) ? elegido : esRolConocido(rol) ? rol : null);
