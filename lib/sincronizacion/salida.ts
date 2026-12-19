import { avisoAlSalir } from "./conexion";

/** Cómo terminó «Salir»: salió, se quedó (no confirmó) o algo falló (no salió). */
export type FinDeSalida = "salio" | "sigue" | "error";

/**
 * «Salir» (S3, S4): intenta mandar lo pendiente (con plazo, ver
 * `pendientesAlSalir`), pregunta si queda algo y cierra la sesión. Tocarlo de
 * nuevo mientras sale no arranca otro: devuelve el mismo. `alCambiar` dice
 * cuándo está saliendo (para «Saliendo…» en el botón). Nunca tira.
 */
export function crearSalida(o: {
  pendientes: () => Promise<number>;
  confirmar: (aviso: string) => boolean;
  salir: () => Promise<void>;
  alCambiar: (saliendo: boolean) => void;
}): () => Promise<FinDeSalida> {
  let enCurso: Promise<FinDeSalida> | null = null;

  async function flujo(): Promise<FinDeSalida> {
    try {
      const aviso = avisoAlSalir(await o.pendientes());
      if (aviso && !o.confirmar(aviso)) return "sigue";
      await o.salir();
      return "salio";
    } catch (error) {
      console.error("[sincronizacion] No se pudo salir:", error);
      return "error";
    }
  }

  return () => {
    if (enCurso) return enCurso;
    o.alCambiar(true);
    enCurso = flujo().finally(() => {
      enCurso = null;
      o.alCambiar(false);
    });
    return enCurso;
  };
}
