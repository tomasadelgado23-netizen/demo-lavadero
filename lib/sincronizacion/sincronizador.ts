import type { Comando } from "@/lib/comandos";
import type { Estado, Rol } from "@/lib/tipos";
import { MAX_LOTE, colaVacia, confirmar, desdeDe, encolar, rebasar, rechazarLote, sinConfirmar, vista, type Base, type Cola, type Desde, type Rechazo, type Resultado } from "./cola";

/** El servidor, visto desde el equipo. Un error de red (o un 5xx) se tira como cualquier `Error`. */
export type Red = {
  /** El id del usuario de la sesión; `null` (o `SinSesion`) si no hay sesión. */
  quien(): Promise<string | null>;
  /** Entra con mail y clave: el id del usuario, o `null` si el mail o la clave no van. */
  entrar(email: string, clave: string): Promise<string | null>;
  /** Cierra la sesión en el servidor. */
  salir(): Promise<void>;
  enviar(comandos: Comando[]): Promise<Resultado[]>;
  /** `null`: nada nuevo desde `desde` (204). `desde` dice de qué usuario y rol es la base: si no es la de la sesión, llega entera. */
  traer(desde: Desde | null): Promise<Base | null>;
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
/** 403 `sin_perfil`: hay sesión, pero el usuario no tiene rol ni local. Reintentar da lo mismo. */
export class SinPerfil extends Error {
  constructor() {
    super("Sin perfil.");
    this.name = "SinPerfil";
  }
}
/** 429 al entrar: el límite de intentos de Better Auth. */
export class DemasiadosIntentos extends Error {
  constructor() {
    super("Demasiados intentos.");
    this.name = "DemasiadosIntentos";
  }
}
export const SIN_LOCAL = "Tu usuario no tiene un local asignado. Pedile al dueño que te lo asigne.";
export const DEMASIADOS_INTENTOS = "Demasiados intentos. Esperá un minuto y probá de nuevo.";

/**
 * El servidor contestó con un error (500, 503…): no es la conexión. Se reintenta;
 * si el mismo envío falla `FALLAS_PARA_DE_A_UNO` veces seguidas, se manda de a uno.
 */
export class FallaDelServidor extends Error {
  constructor(public status: number) {
    super(`El servidor contestó ${status}.`);
    this.name = "FallaDelServidor";
  }
}
/** Cuántos lotes seguidos con error del servidor hasta mandar de a uno: así un comando que lo hace fallar no traba a los demás. */
export const FALLAS_PARA_DE_A_UNO = 3;
/** «Salir» espera a lo sumo esto a que salga lo pendiente; después cuenta lo que queda. */
export const ESPERA_AL_SALIR_MS = 5000;

/** 400 o 403: el servidor no acepta el lote y reenviarlo daría lo mismo. */
export class LoteRechazado extends Error {
  constructor(motivo: string) {
    super(motivo);
    this.name = "LoteRechazado";
  }
}

/**
 * Lo que necesita la pantalla. `entrar`: no hay sesión (o se venció) y se
 * pide mail y clave. `sinLocal`: entró, pero su usuario no tiene local
 * asignado (`SIN_LOCAL`). `pendientes`: lo que el servidor todavía no confirmó.
 */
export type Foto = {
  modo: "cargando" | "entrar" | "servidor" | "sinLocal";
  estado: Estado | null;
  rol: Rol | null;
  conectado: boolean;
  guardando: boolean;
  pendientes: number;
  /** De los pendientes, los que el servidor no pudo guardar mandados de a uno (se siguen intentando). */
  trabados: number;
  /** La última escritura de la cola en el equipo (IndexedDB) falló: si se recarga, lo pendiente se pierde. */
  sinGuardarEnEquipo: boolean;
  /** Se cerró la sesión pero no se pudo borrar del equipo lo del que salió. */
  sinBorrarEnEquipo: boolean;
  /** Con sesión y todavía sin estado: por qué no se pudo traer (se vuelve a probar sola). */
  problema: string | null;
};

/** Para el primer contacto con el servidor que falló: espera de a poco más, hasta un techo. */
const PRIMERA_ESPERA_MS = 1000;
const ESPERA_MAXIMA_MS = 30_000;
type Programar = (fn: () => void, ms: number) => void;

/**
 * El motor de sincronización (S4): la cola, el envío en orden y la traída del
 * estado. Sin `window` ni `fetch`: la red, el guardado y el reloj del sondeo
 * los pone `usarSincronizacion`.
 */
export function crearSincronizador(opciones: { red: Red; guardado: Guardado; alRechazar: (rechazos: Rechazo[]) => void; programar?: Programar }) {
  const { red, guardado, alRechazar } = opciones;
  const programar: Programar = opciones.programar ?? ((fn, ms) => void setTimeout(fn, ms));
  let cola = colaVacia();
  let modo: Foto["modo"] = "cargando";
  let conectado = true;
  let guardando = false;
  let sinGuardarEnEquipo = false;
  let sinBorrarEnEquipo = false;
  let problema: string | null = null;
  // Arrancó sin poder preguntar quién tiene la sesión: antes de mandar o traer nada, se pregunta.
  let sinVerificar = false;
  let espera = PRIMERA_ESPERA_MS;
  let reintento = false;
  let enCurso: Promise<void> | null = null;
  let otraVuelta = false;
  // Lotes seguidos que el servidor contestó con error; desde `FALLAS_PARA_DE_A_UNO`, de a uno.
  let fallasSeguidas = 0;
  // Los que, mandados de a uno, el servidor no pudo guardar: siguen en la cola.
  const trabados = new Set<string>();
  // Cambia al entrar y al salir: una respuesta pedida antes ya no se aplica.
  let generacion = 0;
  let foto = armarFoto();
  const oyentes = new Set<() => void>();

  function armarFoto(): Foto {
    // Sin sesión no se muestra nada de la cola: puede ser de otro usuario.
    const adentro = modo === "servidor";
    return {
      modo,
      estado: adentro ? vista(cola) : null,
      rol: adentro ? (cola.base?.rol ?? null) : null,
      conectado,
      guardando,
      pendientes: sinConfirmar(cola).length,
      trabados: adentro ? sinConfirmar(cola).filter((c) => trabados.has(c.id)).length : 0,
      sinGuardarEnEquipo,
      sinBorrarEnEquipo,
      problema: adentro && !cola.base ? problema : null,
    };
  }

  function avisar() {
    foto = armarFoto();
    oyentes.forEach((o) => o());
  }

  function cambiarCola(nueva: Cola) {
    cola = nueva;
    // Si no se puede guardar en el equipo, la cola sigue en memoria mientras la pestaña esté abierta, y se avisa.
    guardado.guardar(cola).then(
      () => {
        if (!sinGuardarEnEquipo) return;
        sinGuardarEnEquipo = false;
        avisar();
      },
      (error: unknown) => {
        console.error("[sincronizacion] No se pudo guardar la cola en este equipo:", error);
        sinGuardarEnEquipo = true;
        avisar();
      },
    );
  }

  /** Sin sesión: «Entrar». La cola queda guardada (si entra el mismo, se manda), pero no se muestra. */
  function pedirEntrar() {
    modo = "entrar";
    sinVerificar = false;
    // El servidor contestó: no es la conexión.
    conectado = true;
  }

  /** 401: vuelve a «Entrar»; 403 sin perfil: «sin local». Lo demás es la red (o el servidor caído). */
  function sinRed(error: unknown) {
    if (error instanceof SinSesion) pedirEntrar();
    else if (error instanceof SinPerfil) {
      modo = "sinLocal";
      conectado = true;
    } else {
      conectado = false;
      problema =
        error instanceof Error && !(error instanceof TypeError)
          ? `No se pudieron traer los datos (${error.message}). Se vuelve a probar sola.`
          : "No se pudieron traer los datos. Revisá la conexión; se vuelve a probar sola.";
    }
  }

  /** Entró `usuario`: su cola sigue; la de otro se descarta sin mandarse (S3). */
  function usar(usuario: string) {
    // Si es de otro, se reemplaza también lo guardado en el equipo (si no se pudo borrar al salir, acá queda borrado).
    if (cola.usuario !== usuario) {
      cambiarCola(colaVacia(usuario));
      trabados.clear();
      fallasSeguidas = 0;
    }
    generacion += 1;
    modo = "servidor";
    conectado = true;
    sinVerificar = false;
    sinBorrarEnEquipo = false;
    espera = PRIMERA_ESPERA_MS;
    avisar();
  }

  /** Vuelve a probar sola, cada vez esperando más (hasta un techo): nunca se queda trabada. */
  function reintentar() {
    if (reintento) return;
    reintento = true;
    programar(() => {
      reintento = false;
      espera = Math.min(espera * 2, ESPERA_MAXIMA_MS);
      void sincronizar();
    }, espera);
  }

  /**
   * Pregunta quién tiene la sesión. Sin internet sigue con lo guardado (sin
   * mandar ni traer nada hasta saber quién es) y vuelve a probar; si no hay
   * nada guardado, espera cargando. `true` si quedó adentro con ese usuario.
   */
  async function verificar(): Promise<boolean> {
    const pedida = generacion;
    let usuario: string | null;
    try {
      usuario = await red.quien();
    } catch (error) {
      if (pedida !== generacion) return false;
      if (error instanceof SinSesion) {
        pedirEntrar();
        avisar();
        return false;
      }
      modo = cola.base ? "servidor" : "cargando";
      conectado = false;
      sinVerificar = true;
      avisar();
      reintentar();
      return false;
    }
    // Mientras preguntaba salió (o entró otro): la respuesta es de la cookie de antes.
    if (pedida !== generacion) return false;
    if (usuario === null) {
      pedirEntrar();
      avisar();
      return false;
    }
    usar(usuario);
    return true;
  }

  async function traer() {
    if (modo !== "servidor" || sinVerificar) return;
    const pedida = generacion;
    try {
      const nueva = await red.traer(desdeDe(cola));
      if (pedida !== generacion) return;
      if (nueva) cambiarCola(rebasar(cola, nueva));
      conectado = true;
      problema = null;
    } catch (error) {
      if (pedida !== generacion) return;
      sinRed(error);
      // Entró pero todavía no tiene nada que mostrar: no se queda en «Cargando…», vuelve a probar sola esperando más.
      if (modo === "servidor" && !cola.base) reintentar();
    } finally {
      avisar();
    }
  }

  /**
   * Manda lo que no está confirmado (en orden) y, si salió bien, trae el estado
   * nuevo. Antes de mandar pregunta de quién es la sesión: otra pestaña pudo
   * salir y entrar con otro usuario, y lo de uno nunca sale con la cookie de otro (S3).
   */
  async function unaVuelta() {
    if ((sinVerificar || sinConfirmar(cola).length > 0) && !(await verificar())) return;
    if (modo !== "servidor") return;
    const todos = sinConfirmar(cola);
    // De a `MAX_LOTE`: lo que queda sale en la vuelta siguiente.
    const lote = todos.slice(0, MAX_LOTE);
    if (lote.length > 0 && fallasSeguidas >= FALLAS_PARA_DE_A_UNO) {
      if (!(await deAUno(lote))) return;
      if (todos.length > lote.length) otraVuelta = true;
    } else if (lote.length > 0) {
      const pedida = generacion;
      guardando = true;
      avisar();
      try {
        const r = await red.enviar(lote);
        if (pedida !== generacion) return;
        const { cola: nueva, rechazos } = confirmar(cola, r);
        cambiarCola(nueva);
        conectado = true;
        fallasSeguidas = 0;
        if (todos.length > lote.length) otraVuelta = true;
        if (rechazos.length > 0) alRechazar(rechazos);
      } catch (error) {
        if (pedida !== generacion) return;
        if (error instanceof LoteRechazado) {
          const { cola: nueva, rechazos } = rechazarLote(cola, lote, error.message);
          cambiarCola(nueva);
          alRechazar(rechazos);
        } else {
          if (error instanceof FallaDelServidor) fallasSeguidas += 1;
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

  /**
   * Manda el lote de a un comando: el que el servidor no puede guardar (error
   * del servidor) queda en la cola, trabado, y los demás siguen saliendo. Sin
   * conexión (o sin sesión) corta ahí, como un lote. Cuando no queda ninguno
   * trabado, vuelve a mandar en lotes. `false` si hay que cortar la vuelta.
   */
  async function deAUno(lote: Comando[]): Promise<boolean> {
    const pedida = generacion;
    guardando = true;
    avisar();
    try {
      for (const c of lote) {
        try {
          const r = await red.enviar([c]);
          if (pedida !== generacion) return false;
          const { cola: nueva, rechazos } = confirmar(cola, r);
          cambiarCola(nueva);
          conectado = true;
          trabados.delete(c.id);
          if (rechazos.length > 0) alRechazar(rechazos);
        } catch (error) {
          if (pedida !== generacion) return false;
          if (error instanceof FallaDelServidor) {
            trabados.add(c.id);
          } else if (error instanceof LoteRechazado) {
            const { cola: nueva, rechazos } = rechazarLote(cola, [c], error.message);
            cambiarCola(nueva);
            alRechazar(rechazos);
          } else {
            sinRed(error);
            return false;
          }
        }
      }
      if (!sinConfirmar(cola).some((c) => trabados.has(c.id))) {
        trabados.clear();
        fallasSeguidas = 0;
      }
      return true;
    } finally {
      guardando = false;
      avisar();
    }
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
     * trae el estado. Sin sesión (o 401), pide entrar. Sin internet sigue con
     * lo guardado (o cargando, si no hay nada) y vuelve a probar sola.
     */
    async iniciar() {
      const guardada = await guardado.leer().catch(() => null);
      if (guardada) cola = guardada;
      if (await verificar()) await sincronizar();
    },

    /** Mail y clave: `null` si entró; si no, el motivo para mostrar. */
    async entrar(email: string, clave: string): Promise<string | null> {
      let usuario: string | null;
      try {
        usuario = await red.entrar(email, clave);
      } catch (error) {
        return error instanceof DemasiadosIntentos ? DEMASIADOS_INTENTOS : "No se pudo entrar. Revisá la conexión.";
      }
      if (usuario === null) return "Mail o clave incorrectos.";
      usar(usuario);
      await sincronizar();
      return null;
    },

    /**
     * Antes de «salir»: si hay algo sin confirmar, intenta mandarlo (un auto
     * recién cargado suele estar en camino), esperando a lo sumo `esperaMs`.
     * Lo que quede es lo que se pierde. Nunca tira.
     */
    async pendientesAlSalir(esperaMs = ESPERA_AL_SALIR_MS): Promise<number> {
      if (sinConfirmar(cola).length > 0) {
        let plazo: ReturnType<typeof setTimeout> | undefined;
        await Promise.race([
          sincronizar().catch((error: unknown) => console.error("[sincronizacion] No se pudo mandar lo pendiente antes de salir:", error)),
          new Promise<void>((listo) => (plazo = setTimeout(listo, esperaMs))),
        ]);
        clearTimeout(plazo);
      }
      return sinConfirmar(cola).length;
    },

    /**
     * Cierra la sesión y borra del equipo la cola y el estado: el que entra
     * después nunca manda lo del anterior. Si no se pudo cerrar (sin
     * internet), tira el error y no borra nada. Si se cerró pero no se pudo
     * borrar el equipo, sale igual y lo avisa (`sinBorrarEnEquipo`); el
     * próximo que entre lo reemplaza.
     */
    async salir() {
      await red.salir();
      generacion += 1;
      cola = colaVacia();
      trabados.clear();
      fallasSeguidas = 0;
      pedirEntrar();
      guardando = false;
      problema = null;
      avisar();
      try {
        await guardado.borrar();
      } catch (error) {
        console.error("[sincronizacion] Se cerró la sesión pero no se pudo borrar la cola de este equipo:", error);
        sinBorrarEnEquipo = true;
        avisar();
      }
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
