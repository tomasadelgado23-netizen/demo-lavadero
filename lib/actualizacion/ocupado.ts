import type { Situacion } from "./decidir";

/**
 * Lo que tiene ocupada la pantalla. Cada pieza lo anota mientras dura (con
 * `useOcupado`): un formulario nuevo que guarda lo escrito en su propio estado
 * también tiene que anotarse, o una actualización se lo lleva.
 */
export type Motivo = keyof typeof CUANTO;

/** `sinLeer`: no se recarga ni tocando «Actualizar» hasta «Entendido». `aMedias`: al recargar se perdería. `mirando`: alguien lo tiene que leer. `abierta`: solo está abierto, y se puede olvidar. */
const CUANTO = {
  /** El auto a medio cargar, también con la hoja cerrada. */
  auto: "aMedias",
  /** Cualquier hoja al costado: cargar auto, gasto, contar la caja, el auto, cambiar la clave. */
  hoja: "aMedias",
  /** Los medios de pago a la vista. */
  cobro: "aMedias",
  /** Lo escrito en Ajustes (local, mensajes, seguimiento, catálogo) o en la ficha del cliente. */
  campos: "aMedias",
  cuenta: "aMedias",
  /** El alta, el cambio de rol o un pedido de Usuarios en camino. */
  usuario: "aMedias",
  /** Se muestra una sola vez. */
  claveTemporal: "aMedias",
  /** «Cambiar mi clave» en camino. */
  clave: "aMedias",
  mensajeLibre: "aMedias",
  menu: "abierta",
  /** Un servicio o adicional abierto, sin nada escrito. */
  formulario: "abierta",
  /** Una promo elegida sin activar. */
  promo: "abierta",
  /** El aviso de lo que no se guardó (QA 31/12, S3). */
  rechazo: "sinLeer",
  /** Un aviso de abajo que no vuelve a salir: un WhatsApp sin mandar. */
  novedad: "mirando",
  saliendo: "mirando",
  impresion: "mirando",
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
        // La más fuerte de las que haya.
        ocupada: (["sinLeer", "aMedias", "mirando", "abierta"] as const).find((c) => motivos.some((m) => CUANTO[m] === c)) ?? "libre",
        autoAMedias: motivos.includes("auto"),
      };
    },
  };
}
export type Ocupaciones = ReturnType<typeof crearOcupaciones>;

/** Las de esta pestaña. */
export const ocupaciones = crearOcupaciones();
