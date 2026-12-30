import { useEffect, useRef, useSyncExternalStore } from "react";
import { ocupaciones } from "@/lib/actualizacion/ocupado";
import { conectarPantalla } from "@/lib/actualizacion/pantalla";
import { SIN_BOTON, crearIntentos, crearVigia, type Entorno } from "@/lib/actualizacion/vigia";
import { versionDelServidor } from "@/lib/sincronizacion/red";
import type { Foto } from "@/lib/sincronizacion/sincronizador";

const CADA_MS = 5000;

let vigia: ReturnType<typeof crearVigia> | null = null;
const obtener = () =>
  (vigia ??= crearVigia({
    propia: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA,
    // No la hora del equipo: si la corrigen de golpe, parecería que nadie la tocó.
    ahora: () => performance.now(),
    intentos: crearIntentos(() => sessionStorage),
    ocupaciones,
    recargar: () => location.reload(),
  }));

export const entornoDe = (f: Pick<Foto, "modo" | "conectado" | "pendientes" | "guardando" | "trabados" | "sinGuardarEnEquipo">): Entorno => ({
  servidor: versionDelServidor(),
  adentro: f.modo === "servidor",
  enLinea: navigator.onLine && f.conectado,
  sinMandar: f.pendientes > 0 || f.guardando,
  trabados: f.trabados > 0 && !f.sinGuardarEnEquipo,
});

/** La app se actualiza sola en un buen momento; si no lo encuentra, `boton` pide mostrar «Actualizar». */
export function useActualizacion(foto: Foto) {
  const { boton, aviso } = useSyncExternalStore((o) => obtener().suscribir(o), () => obtener().foto(), () => SIN_BOTON);
  const ultima = useRef(foto);
  useEffect(() => {
    ultima.current = foto;
  });
  useEffect(() => {
    const v = obtener();
    const cortar = conectarPantalla(window, { tocar: v.tocar, ocupaciones });
    const reloj = setInterval(() => v.mirar(entornoDe(ultima.current)), CADA_MS);
    return () => {
      clearInterval(reloj);
      cortar();
    };
  }, []);
  return { boton, aviso, actualizar: () => obtener().pedir(entornoDe(foto)) };
}
