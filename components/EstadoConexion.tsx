import { useSyncExternalStore } from "react";
import { GUARDANDO, textoDeConexion } from "@/lib/sincronizacion/conexion";
import { relojDelEquipo, suscribirReloj } from "@/lib/sincronizacion/red";
import type { Foto } from "@/lib/sincronizacion/sincronizador";

/**
 * «Sin conexión, N pendientes», «Guardando…» o el reloj del equipo corrido; nada
 * cuando todo está en el servidor (S4). «Guardando…» va encima, en el hueco de
 * arriba, para no correr la pantalla con cada toque; lo que dura ocupa su
 * renglón. El `role="status"` está siempre: así se anuncia.
 */
export function EstadoConexion({ foto }: { foto: Foto }) {
  const reloj = useSyncExternalStore(suscribirReloj, relojDelEquipo, () => null);
  const texto = textoDeConexion({ ...foto, reloj });
  return (
    <div role="status" className="relative z-20 shrink-0">
      {texto === null ? null : texto === GUARDANDO ? (
        <p className="pointer-events-none absolute top-4 right-14 rounded bg-fondo px-1.5 text-sm leading-5 text-tinta-suave lg:top-1 lg:right-6.5 bajita:top-0">{texto}</p>
      ) : (
        <p className="bg-lateral px-4 py-2 text-sm text-tinta-suave lg:px-6 lg:py-1.5">{texto}</p>
      )}
    </div>
  );
}
