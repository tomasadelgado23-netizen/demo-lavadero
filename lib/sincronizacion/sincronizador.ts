import type { Comando } from "@/lib/comandos";
import type { Estado, Rol } from "@/lib/tipos";
import { colaVacia, confirmar, encolar, rebasar, rechazarLote, sinConfirmar, vista, type Base, type Cola, type Rechazo, type Resultado } from "./cola";

/** El servidor, visto desde el equipo. Un error de red (o un 5xx) se tira como cualquier `Error`. */
export type Red = {
  enviar(comandos: Comando[]): Promise<Resultado[]>;
  /** `null`: nada nuevo desde `desde` (204). */
  traer(desde: number | null): Promise<Base | null>;
};
/** Donde queda la cola en el equipo (IndexedDB): sobrevive a cerrar la pestaña sin internet. */
export type Guardado = { leer(): Promise<Cola | null>; guardar(c: Cola): Promise<void> };

/** 401: no hay sesión (o se venció). */
export class SinSesion extends Error {
  constructor() {
    super("Sin sesión.");
    this.name = "SinSesion";
  }
}
/** 400 o 403: el servidor no acepta el lote y reenviarlo daría lo mismo. */
export class LoteRechazado extends Error {
  constructor(motivo: string) {
    super(motivo);
    this.name = "LoteRechazado";
  }
}

/**
 * Lo que necesita la pantalla. `demo`: no hay sesión y la app sigue como hoy,
 * en la pestaña. `pendientes`: lo que el servidor todavía no confirmó.
 */
export type Foto = {
  modo: "cargando" | "demo" | "servidor";
  estado: Estado | null;
  rol: Rol | null;
  conectado: boolean;
  guardando: boolean;
  pendientes: number;
};

/**
 * El motor de sincronización (S4): la cola, el envío en orden y la traída del
 * estado. Sin `window` ni `fetch`: la red, el guardado y el reloj del sondeo
 * los pone `usarSincronizacion`.
 */
export function crearSincronizador(opciones: { red: Red; guardado: Guardado; alRechazar: (rechazos: Rechazo[]) => void }) {
  const { red, guardado, alRechazar } = opciones;
  let cola = colaVacia();
  let modo: Foto["modo"] = "cargando";
  let conectado = true;
  let guardando = false;
  let enCurso: Promise<void> | null = null;
  let otraVuelta = false;
  let foto = armarFoto();
  const oyentes = new Set<() => void>();

  function armarFoto(): Foto {
    return { modo, estado: vista(cola), rol: cola.base?.rol ?? null, conectado, guardando, pendientes: sinConfirmar(cola).length };
  }

  function avisar() {
    foto = armarFoto();
    oyentes.forEach((o) => o());
  }

  function cambiarCola(nueva: Cola) {
    cola = nueva;
    // Si no se puede guardar en el equipo, la cola sigue en memoria mientras la pestaña esté abierta.
    void guardado.guardar(cola).catch(() => {});
  }

  function sinRed(error: unknown) {
    if (error instanceof SinSesion && modo !== "servidor") throw error;
    conectado = false;
  }

  async function traer() {
    try {
      const nueva = await red.traer(cola.base?.seq ?? null);
      if (nueva) cambiarCola(rebasar(cola, nueva));
      conectado = true;
    } catch (error) {
      sinRed(error);
    } finally {
      avisar();
    }
  }

  /** Manda lo que no está confirmado (en orden) y, si salió bien, trae el estado nuevo. */
  async function unaVuelta() {
    const lote = sinConfirmar(cola);
    if (lote.length > 0) {
      guardando = true;
      avisar();
      try {
        const r = await red.enviar(lote);
        const { cola: nueva, rechazos } = confirmar(cola, r);
        cambiarCola(nueva);
        conectado = true;
        if (rechazos.length > 0) alRechazar(rechazos);
      } catch (error) {
        if (error instanceof LoteRechazado) {
          const { cola: nueva, rechazos } = rechazarLote(cola, lote, error.message);
          cambiarCola(nueva);
          alRechazar(rechazos);
        } else {
          sinRed(error);
          return;
        }
      } finally {
        guardando = false;
        avisar();
      }
    }
    await traer();
  }

  /** Una sola vuelta a la vez: si piden otra mientras corre, se hace una más al terminar. */
  function sincronizar(): Promise<void> {
    if (enCurso) {
      otraVuelta = true;
      return enCurso;
    }
    enCurso = (async () => {
      do {
        otraVuelta = false;
        await unaVuelta();
      } while (otraVuelta);
    })().finally(() => {
      enCurso = null;
    });
    return enCurso;
  }

  return {
    foto: () => foto,
    suscribir(oyente: () => void) {
      oyentes.add(oyente);
      return () => void oyentes.delete(oyente);
    },

    /**
     * Arranca con lo guardado en el equipo, si hay, y prueba traer el estado.
     * Sin sesión, o sin internet y sin nada guardado, queda en demo.
     */
    async iniciar() {
      const guardada = await guardado.leer().catch(() => null);
      if (guardada?.base) {
        cola = guardada;
        modo = "servidor";
        avisar();
      }
      try {
        await sincronizar();
      } catch {
        // Sin sesión: queda en demo.
      }
      modo = cola.base ? "servidor" : "demo";
      if (modo === "demo") conectado = true;
      avisar();
    },

    /** Lo hecho se ve al instante y sale cuando se pueda. */
    hacer(comando: Comando) {
      cambiarCola(encolar(cola, comando));
      avisar();
      void sincronizar();
    },

    sincronizar,
    traer,

    /** El navegador dice que se cortó (`offline`): no espera a que falle un pedido. */
    sinConexion() {
      conectado = false;
      avisar();
    },
  };
}

export type Sincronizador = ReturnType<typeof crearSincronizador>;
