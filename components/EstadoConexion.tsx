import { useSyncExternalStore } from "react";
import { textoDeConexion } from "@/lib/sincronizacion/conexion";
import { relojDelEquipo, suscribirReloj } from "@/lib/sincronizacion/red";
import type { Foto } from "@/lib/sincronizacion/sincronizador";

/** «Sin conexión · N pendientes», «Guardando…» o el reloj del equipo corrido; nada cuando todo está en el servidor (S4). */
export function EstadoConexion({ foto }: { foto: Foto }) {
  const reloj = useSyncExternalStore(suscribirReloj, relojDelEquipo, () => null);
  const texto = textoDeConexion({ ...foto, reloj });
  if (texto === null) return null;
  return (
    <p role="status" className="border-b border-borde bg-lateral px-4 py-2 text-sm text-tinta-suave lg:px-6 lg:py-1.5">
      {texto}
    </p>
  );
}
