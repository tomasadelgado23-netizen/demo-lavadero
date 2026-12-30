import type { Situacion } from "./decidir";

/**
 * Lo que tiene ocupada la pantalla. Cada pieza lo anota mientras dura (con
 * `useOcupado`): un formulario nuevo que guarda lo escrito en su propio estado
 * también tiene que anotarse, o una actualización se lo lleva.
 */
export type Motivo = keyof typeof SE_PIERDE;

/** Si al recargar se perdería. Lo que no, igual espera: está abierto o alguien lo tiene que leer. */
const SE_PIERDE = {
  /** El auto a medio cargar, también con la hoja cerrada. */
  auto: true,
  /** Cualquier hoja al costado: cargar auto, gasto, contar la caja, el auto, cambiar la clave. */
  hoja: true,
  /** Los medios de pago a la vista. */
  cobro: true,
  /** Lo escrito en Ajustes (local, mensajes, seguimiento, catálogo) o en la ficha del cliente. */
  campos: true,
  cuenta: true,
  /** El alta, el cambio de rol o un pedido de Usuarios en camino. */
  usuario: true,
  /** Se muestra una sola vez. */
  claveTemporal: true,
  /** «Cambiar mi clave» en camino. */
  clave: true,
  mensajeLibre: true,
  menu: false,
  /** Un servicio o adicional abierto, sin nada escrito. */
  formulario: false,
  /** Una promo elegida sin activar. */
  promo: false,
  /** Un aviso de abajo que no vuelve a salir: un rechazo o un WhatsApp sin mandar. */
  novedad: false,
  saliendo: false,
  impresion: false,
} as const;

export function crearOcupaciones() {
  const anotadas = new Map<symbol, Motivo>();
  return {
    /** Devuelve cómo soltarlo. */
    registrar(motivo: Motivo) {
      const clave = Symbol(motivo);
      anotadas.set(clave, motivo);
      return () => void anotadas.delete(clave);
    },
    estado(): Pick<Situacion, "ocupada" | "autoAMedias"> {
      const motivos = [...anotadas.values()];
      return {
        ocupada: motivos.some((m) => SE_PIERDE[m]) ? "aMedias" : motivos.length > 0 ? "mirando" : "libre",
        autoAMedias: motivos.includes("auto"),
      };
    },
  };
}
export type Ocupaciones = ReturnType<typeof crearOcupaciones>;

/** Las de esta pestaña. */
export const ocupaciones = crearOcupaciones();
