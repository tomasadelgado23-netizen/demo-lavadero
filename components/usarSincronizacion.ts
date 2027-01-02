import { useEffect, useRef, useSyncExternalStore } from "react";
import type { Comando } from "@/lib/comandos";
import type { Rechazo } from "@/lib/sincronizacion/cola";
import { guardadoIndexedDB } from "@/lib/sincronizacion/indexeddb";
import { redHttp } from "@/lib/sincronizacion/red";
import { crearSincronizador, type Foto, type Sincronizador } from "@/lib/sincronizacion/sincronizador";
import type { Estado, Rol } from "@/lib/tipos";

/** Cada cuánto se pregunta si hay algo nuevo (lo de los otros equipos). */
const SONDEO_MS = 5000;
const CARGANDO: Foto = { modo: "cargando", estado: null, rol: null, conectado: true, guardando: false, pendientes: 0, trabados: 0, sinGuardarEnEquipo: false, sinBorrarEnEquipo: false, problema: null };

// Uno por pestaña: la cola es una sola aunque se monte dos veces.
let sincronizador: Sincronizador | null = null;
let iniciado = false;
const oyentesDeRechazos = new Set<(rechazos: Rechazo[]) => void>();

function obtener() {
  sincronizador ??= crearSincronizador({
    red: redHttp,
    guardado: guardadoIndexedDB,
    alRechazar: (rechazos) => oyentesDeRechazos.forEach((o) => o(rechazos)),
  });
  return sincronizador;
}

/**
 * El servidor visto desde la pantalla (S1, S4): el estado con lo pendiente
 * encima, cómo está la conexión y `hacer` para mandar un comando. Sin sesión
 * (o si se vence), `modo` queda en «entrar»: `entrar` y `salir` manejan la
 * cuenta. `alRechazar`: lo que el servidor no aceptó, con el estado y el rol de ahora, para avisarlo.
 */
export function useSincronizacion(alRechazar: (rechazos: Rechazo[], estado: Estado | null, rol: Rol | null) => void) {
  const foto = useSyncExternalStore(
    (o) => obtener().suscribir(o),
    () => obtener().foto(),
    () => CARGANDO,
  );

  const avisar = useRef(alRechazar);
  useEffect(() => {
    avisar.current = alRechazar;
  });
  useEffect(() => {
    const oyente = (rechazos: Rechazo[]) => {
      const { estado, rol } = obtener().foto();
      avisar.current(rechazos, estado, rol);
    };
    oyentesDeRechazos.add(oyente);
    if (!iniciado) {
      iniciado = true;
      void obtener().iniciar();
    }
    return () => void oyentesDeRechazos.delete(oyente);
  }, []);

  // Con sesión: pregunta cada tanto, y al volver internet manda la cola en orden.
  const enServidor = foto.modo === "servidor";
  useEffect(() => {
    if (!enServidor) return;
    const s = obtener();
    const sincronizar = () => void s.sincronizar();
    const sinConexion = () => s.sinConexion();
    if (!navigator.onLine) sinConexion();
    const sondeo = setInterval(() => navigator.onLine && sincronizar(), SONDEO_MS);
    window.addEventListener("online", sincronizar);
    window.addEventListener("offline", sinConexion);
    return () => {
      clearInterval(sondeo);
      window.removeEventListener("online", sincronizar);
      window.removeEventListener("offline", sinConexion);
    };
  }, [enServidor]);

  return {
    foto,
    hacer: (c: Comando) => obtener().hacer(c),
    entrar: (email: string, clave: string) => obtener().entrar(email, clave),
    pendientesAlSalir: () => obtener().pendientesAlSalir(),
    salir: () => obtener().salir(),
  };
}
