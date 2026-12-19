import type { Cliente } from "../tipos";

/**
 * Para el mensaje que va a todos de una vez desde el teléfono (S7, una lista de
 * difusión): sin nombre, así el saludo queda «¡Hola!».
 */
export const PARA_TODOS: Cliente = {
  id: "",
  autos: [],
  telefono: "",
  nombre: null,
  habitual: false,
  sinPromos: false,
  descuento: null,
  promoEn: null,
  nota: null,
};

export const hola = (c: Cliente) => (c.nombre ? `¡Hola, ${c.nombre.split(" ")[0]}!` : "¡Hola!");
export const autos = (n: number) => (n === 1 ? "1 auto" : `${n} autos`);

/** Va en todo mensaje que ofrece algo (marketing para Meta). Nunca en el aviso de auto listo. */
export const BAJA = "Si no querés recibir promos, respondé BAJA.";

/** Cambia cada marca, como {saludo}, por lo de este cliente. Las que no conoce quedan como están. */
export const completar = (plantilla: string, marcas: Record<string, string>) =>
  plantilla.replace(/\{(\w+)\}/g, (marca, nombre: string) => marcas[nombre] ?? marca);

/** Para el equipo: quién es, por su nombre si lo tiene, y con qué auto. */
export const quien = (c: Cliente, patente: string) => (c.nombre ? `${c.nombre.split(" ")[0]} (${patente})` : patente);
