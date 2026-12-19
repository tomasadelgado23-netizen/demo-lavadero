import { useEffect, useState } from "react";
import { horaDePared } from "@/lib/sincronizacion/reloj";

/** Cada cuánto se mira el reloj: la pantalla nunca queda más de esto atrasada. */
const CADA_MS = 15_000;

/**
 * La hora de la pantalla (S5): el reloj del equipo en Córdoba, como
 * `Estado.ahora`. Avanza sola, aunque nadie toque nada.
 */
export function useAhora(): number {
  const [ahora, setAhora] = useState(() => horaDePared(new Date()));
  useEffect(() => {
    const mirar = () => setAhora(horaDePared(new Date()));
    const reloj = setInterval(mirar, CADA_MS);
    // Al volver a la pestaña (o al despertar el celular) se pone al día enseguida.
    document.addEventListener("visibilitychange", mirar);
    return () => {
      clearInterval(reloj);
      document.removeEventListener("visibilitychange", mirar);
    };
  }, []);
  return ahora;
}
