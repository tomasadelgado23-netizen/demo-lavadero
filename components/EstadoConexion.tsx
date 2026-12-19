import { textoDeConexion } from "@/lib/sincronizacion/conexion";
import type { Foto } from "@/lib/sincronizacion/sincronizador";

/** «Sin conexión · N pendientes» o «Guardando…»; nada cuando todo está en el servidor (S4). */
export function EstadoConexion({ foto }: { foto: Foto }) {
  const texto = textoDeConexion(foto);
  if (texto === null) return null;
  return (
    <p role="status" className="border-b border-borde bg-lateral px-4 py-2 text-sm text-tinta-suave lg:px-6 lg:py-1.5">
      {texto}
    </p>
  );
}
