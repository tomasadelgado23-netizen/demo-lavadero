import { useState } from "react";
import { textoDeRechazos } from "@/lib/rechazos";
import type { Rechazo } from "@/lib/sincronizacion/cola";
import type { Estado, Rol } from "@/lib/tipos";
import type { Novedad } from "./tipos-app";

/**
 * Los avisos de abajo. `novedad`: la confirmación de lo último, que se va con la
 * siguiente o al cambiar de sección. Lo que el servidor no aceptó va aparte (QA
 * 31/12, S3): cada tanda es un aviso, con sus motivos y montos de ese momento, y
 * queda hasta «Entendido». Es del rol que lo mandó: si en este equipo entra
 * otro, no ve los montos ajenos ni los borra.
 */
export function useAvisos() {
  const [novedad, setNovedad] = useState<Novedad | null>(null);
  const [sinLeer, setSinLeer] = useState<{ rol: Rol | null; texto: string }[]>([]);
  return {
    novedad,
    setNovedad,
    /** Los que faltan leer, el más viejo primero. */
    sinGuardarDe: (rol: Rol | null) => sinLeer.filter((x) => x.rol === rol).map((x) => x.texto),
    /** Lo que no aceptó el servidor. */
    rechazar: (rechazos: Rechazo[], estado: Estado | null, rol: Rol | null) => {
      // La confirmación de lo que al final no se guardó ya no vale.
      setNovedad(null);
      setSinLeer((previos) => [...previos, { rol, texto: textoDeRechazos(rechazos, estado) }]);
    },
    /** Lo que frenó este equipo antes de encolarlo: no se perdió nada, se dice en el momento. */
    vetar: (rechazo: Rechazo, estado: Estado) => setNovedad({ texto: textoDeRechazos([rechazo], estado) }),
    /** Leído el primero de ese rol. */
    entendido: (rol: Rol | null) =>
      setSinLeer((previos) => {
        const primero = previos.findIndex((x) => x.rol === rol);
        return previos.filter((_, i) => i !== primero);
      }),
  };
}
