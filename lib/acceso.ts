import { LOCALES, nombreDeArranque, nombreLocal } from "./negocio";
import type { Estado, LocalId, Rol } from "./tipos";

/*
 * Qué ve cada rol en la pantalla (reunión 16/12, S10). Quién es cada uno lo
 * dice la sesión (S3); lo que no puede tocar, el servidor no se lo acepta.
 */

const SECCIONES = ["mostrador", "detailing", "avisos", "clientes", "caja", "finanzas", "ajustes"] as const;
export type Seccion = (typeof SECCIONES)[number];

/** «Encargado del Local 1»; con el nombre que le puso el dueño, «Encargado de Sucursal Alvear». */
export function nombreRol(rol: Rol, e: Pick<Estado, "locales">) {
  if (rol === "dueno") return "Dueño";
  const nombre = nombreLocal(e, rol);
  return nombre === nombreDeArranque(rol) ? `Encargado del ${nombre}` : `Encargado de ${nombre}`;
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

/** El local que se muestra: el encargado siempre el suyo; el dueño, el que eligió (`null`: todavía no eligió). */
export const localQueVe = (rol: Rol, elegido: LocalId | null): LocalId | null => (rol === "dueno" ? elegido : rol);
