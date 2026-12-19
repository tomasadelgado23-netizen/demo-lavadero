import type { Comando } from "@/lib/comandos";
import type { Estado, Rol } from "@/lib/tipos";
import { colaVacia, confirmar, encolar, rebasar, rechazarLote, sinConfirmar, vista, type Base, type Cola, type Rechazo, type Resultado } from "./cola";

/** El servidor, visto desde el equipo. Un error de red (o un 5xx) se tira como cualquier `Error`. */
export type Red = {
  /** El id del usuario de la sesión; `null` si no hay sesión. */
  quien(): Promise<string | null>;
  /** Entra con mail y clave: el id del usuario, o `null` si el mail o la clave no van. */
  entrar(email: string, clave: string): Promise<string | null>;
  /** Cierra la sesión en el servidor. */
  salir(): Promise<void>;
  enviar(comandos: Comando[]): Promise<Resultado[]>;
  /** `null`: nada nuevo desde `desde` (204). */
  traer(desde: number | null): Promise<Base | null>;
};
/** Donde queda la cola en el equipo (IndexedDB): sobrevive a cerrar la pestaña sin internet. */
export type Guardado = { leer(): Promise<Cola | null>; guardar(c: Cola): Promise<void>; borrar(): Promise<void> };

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
 * Lo que necesita la pantalla. `entrar`: no hay sesión (o se venció) y se
 * pide mail y clave. `pendientes`: lo que el servidor todavía no confirmó.
 */
export type Foto = {
  modo: "cargando" | "entrar" | "servidor";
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
  // Cambia al entrar y al salir: una respuesta pedida antes ya no se aplica.
  let generacion = 0;
  let foto = armarFoto();
  const oyentes = new Set<() => void>();

  function armarFoto(): Foto {
    // Sin sesión no se muestra nada de la cola: puede ser de otro usuario.
    const adentro = modo === "servidor";
    return { modo, estado: adentro ? vista(cola) : null, rol: adentro ? (cola.base?.rol ?? null) : null, conectado, guardando, pendientes: sinConfirmar(cola).length };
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

  /** 401: vuelve a «Entrar» y la cola queda guardada (si entra el mismo, se manda). Lo demás es la red. */
  function sinRed(error: unknown) {
    if (error instanceof SinSesion) modo = "entrar";
    else conectado = false;
  }

  /** Entró `usuario`: su cola sigue; la de otro se descarta sin mandarse (S3). */
  function usar(usuario: string) {
    if (cola.usuario !== usuario) cambiarCola(colaVacia(usuario));
    generacion += 1;
    modo = "servidor";
    conectado = true;
    avisar();
  }

  async function traer() {
    if (modo !== "servidor") return;
    const pedida = generacion;
    try {
      const nueva = await red.traer(cola.base?.seq ?? null);
      if (pedida !== generacion) return;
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
    if (modo !== "servidor") return;
    const lote = sinConfirmar(cola);
    if (lote.length > 0) {
      const pedida = generacion;
      guardando = true;
      avisar();
      try {
        const r = await red.enviar(lote);
        if (pedida !== generacion) return;
        const { cola: nueva, rechazos } = confirmar(cola, r);
        cambiarCola(nueva);
        conectado = true;
        if (rechazos.length > 0) alRechazar(rechazos);
      } catch (error) {
        if (pedida !== generacion) return;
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
     * Arranca con lo guardado en el equipo si es del usuario de la sesión, y
     * trae el estado. Sin internet sigue con lo guardado. Sin sesión, o sin
     * internet y sin nada guardado, pide entrar.
     */
    async iniciar() {
      const guardada = await guardado.leer().catch(() => null);
      if (guardada) cola = guardada;
      let usuario: string | null;
      try {
        usuario = await red.quien();
      } catch {
        modo = cola.base ? "servidor" : "entrar";
        conectado = !cola.base;
        avisar();
        return;
      }
      if (usuario === null) {
        modo = "entrar";
        avisar();
        return;
      }
      usar(usuario);
      await sincronizar();
    },

    /** Mail y clave: `null` si entró; si no, el motivo para mostrar. */
    async entrar(email: string, clave: string): Promise<string | null> {
      let usuario: string | null;
      try {
        usuario = await red.entrar(email, clave);
      } catch {
        return "No se pudo entrar. Revisá la conexión.";
      }
      if (usuario === null) return "Mail o clave incorrectos.";
      usar(usuario);
      await sincronizar();
      return null;
    },

    /**
     * Cierra la sesión y borra del equipo la cola y el estado: el que entra
     * después nunca manda lo del anterior. Si no se pudo cerrar (sin
     * internet), tira el error y no borra nada.
     */
    async salir() {
      await red.salir();
      generacion += 1;
      cola = colaVacia();
      modo = "entrar";
      conectado = true;
      guardando = false;
      avisar();
      await guardado.borrar();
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
