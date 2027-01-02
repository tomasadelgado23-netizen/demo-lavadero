import { useState } from "react";
import { textoDeRechazos } from "@/lib/rechazos";
import type { Rechazo } from "@/lib/sincronizacion/cola";
import type { Estado, Rol } from "@/lib/tipos";
import type { Novedad } from "./tipos-app";

/** El mismo pedido frenado por lo mismo: otro toque en el mismo botón. */
const mismo = (a: Rechazo, b: Rechazo) => a.motivo === b.motivo && a.comando.tipo === b.comando.tipo && JSON.stringify(a.comando.datos) === JSON.stringify(b.comando.datos);

/**
 * Los avisos de abajo. `novedad`: la confirmación de lo último, que se va con la
 * siguiente o al cambiar de sección. Lo que no se guardó va aparte (QA 31/12,
 * S3): se junta y queda hasta «Entendido». Es del rol que lo mandó: si en este
 * equipo entra otro, no ve los montos ajenos.
 */
export function useAvisos() {
  const [novedad, setNovedad] = useState<Novedad | null>(null);
  const [perdido, setPerdido] = useState<{ rol: Rol | null; rechazos: Rechazo[]; texto: string } | null>(null);
  const sumar = (nuevos: Rechazo[], estado: Estado | null, rol: Rol | null, soloDistintos: boolean) => {
    // La confirmación de lo que al final no se guardó ya no vale.
    setNovedad(null);
    setPerdido((p) => {
      const previos = p?.rol === rol ? p.rechazos : [];
      const rechazos = [...previos, ...(soloDistintos ? nuevos.filter((n) => !previos.some((x) => mismo(x, n))) : nuevos)];
      return { rol, rechazos, texto: textoDeRechazos(rechazos, estado) };
    });
  };
  return {
    novedad,
    setNovedad,
    sinGuardarDe: (rol: Rol | null) => (perdido && perdido.rol === rol ? perdido.texto : null),
    /** Lo que no aceptó el servidor. */
    rechazar: (rechazos: Rechazo[], estado: Estado | null, rol: Rol | null) => sumar(rechazos, estado, rol, false),
    /** Lo que frenó este equipo antes de encolarlo. */
    vetar: (rechazo: Rechazo, estado: Estado, rol: Rol) => sumar([rechazo], estado, rol, true),
    entendido: () => setPerdido(null),
  };
}
