import { useEffect, useState } from "react";
import { textoDeRechazos } from "@/lib/rechazos";
import type { Rechazo } from "@/lib/sincronizacion/cola";
import type { Estado, Rol } from "@/lib/tipos";
import type { Novedad } from "./tipos-app";

type SinLeer = { rol: Rol | null; texto: string }[];
const CLAVE = "lavadero:sin-leer";
type Almacen = () => Pick<Storage, "getItem" | "setItem" | "removeItem">;
const DE_LA_PESTANA: Almacen = () => sessionStorage;

/** Recargar la página es lo primero que se prueba cuando algo falla: lo que falta leer no se va con eso. */
export function leerSinLeer(almacen = DE_LA_PESTANA): SinLeer {
  try {
    const guardado: unknown = JSON.parse(almacen().getItem(CLAVE) ?? "[]");
    return Array.isArray(guardado) ? guardado : [];
  } catch {
    return [];
  }
}
export function guardarSinLeer(avisos: SinLeer, almacen = DE_LA_PESTANA) {
  try {
    if (avisos.length > 0) almacen().setItem(CLAVE, JSON.stringify(avisos));
    else almacen().removeItem(CLAVE);
  } catch {
    // Sin permiso para guardar: queda solo en esta pantalla.
  }
}

/**
 * Los avisos de abajo. `novedad`: la confirmación de lo último, que se va con la
 * siguiente o al cambiar de sección. Lo que el servidor no aceptó va aparte (QA
 * 31/12, S3): cada tanda es un aviso, con sus motivos y montos de ese momento, y
 * queda hasta «Entendido». Es del rol que lo mandó: si en este equipo entra
 * otro, no ve los montos ajenos ni los borra.
 */
export function useAvisos() {
  const [novedad, setNovedad] = useState<Novedad | null>(null);
  const [sinLeer, setSinLeer] = useState<SinLeer>(() => leerSinLeer());
  useEffect(() => guardarSinLeer(sinLeer), [sinLeer]);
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
    /** Al salir: en un equipo compartido no queda nada, tampoco guardado. */
    olvidar: () => setSinLeer([]),
    /** Leído el primero de ese rol. */
    entendido: (rol: Rol | null) =>
      setSinLeer((previos) => {
        const primero = previos.findIndex((x) => x.rol === rol);
        return previos.filter((_, i) => i !== primero);
      }),
  };
}
