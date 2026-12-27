import type { Seccion } from "./acceso";

/** La sección y la vista de Inicio, en la URL (`#caja`, `#inicio/hora`): recargar no las pierde. */
const NOMBRE: Record<Seccion, string> = {
  mostrador: "inicio",
  detailing: "detailing",
  caja: "caja",
  clientes: "clientes",
  avisos: "avisos",
  finanzas: "finanzas",
  ajustes: "ajustes",
};

export type Ruta = { seccion: Seccion; porHora: boolean };

export const hashDe = (seccion: Seccion, porHora = false) => `#${NOMBRE[seccion]}${seccion === "mostrador" && porHora ? "/hora" : ""}`;

/** Lo que no se conoce vuelve a Inicio; lo que el rol no ve lo resuelve `vistaQueVe`. */
export function leerRuta(hash: string): Ruta {
  const [nombre, vista] = hash.replace(/^#/, "").toLowerCase().split("/");
  const seccion = (Object.keys(NOMBRE) as Seccion[]).find((s) => NOMBRE[s] === nombre) ?? "mostrador";
  return { seccion, porHora: nombre === "inicio" && vista === "hora" };
}
