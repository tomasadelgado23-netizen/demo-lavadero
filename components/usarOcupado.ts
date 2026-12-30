import { useEffect } from "react";
import { ocupaciones, type Motivo } from "@/lib/actualizacion/ocupado";

/** Lo que corre el efecto: aparte, para probarlo sin DOM. */
export const efectoOcupado = (motivo: Motivo, activo: boolean) => (activo ? ocupaciones.registrar(motivo) : undefined);

/** Mientras `activo`, la app no se recarga sola para actualizarse (ver `lib/actualizacion/ocupado.ts`). */
export function useOcupado(motivo: Motivo, activo: boolean) {
  useEffect(() => efectoOcupado(motivo, activo), [motivo, activo]);
}
