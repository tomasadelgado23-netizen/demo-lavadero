import { describe, expect, it, vi } from "vitest";

import { intentar, type Comando } from "@/lib/comandos";
import { MINUTO } from "@/lib/formato";
import { DATOS, nuevo } from "@/lib/pruebas/acciones";
import { proyeccion } from "@/lib/proyeccion";
import type { Estado, LocalId, Rol } from "@/lib/tipos";
import { MAX_LOTE, fusionar, type Base, type Cola, type Resultado } from "./cola";
import { DEMASIADOS_INTENTOS, DemasiadosIntentos, FALLAS_PARA_AVISAR, FallaDelServidor, LoteRechazado, SIN_LOCAL, SinPerfil, SinSesion, TiempoAgotado, crearSincronizador, type Guardado, type Red } from "./sincronizador";
import { avisoAlSalir, avisoDeFallidas, textoDeConexion } from "./conexion";
import { crearSalida } from "./salida";

/**
 * La cola del equipo (S4) contra un servidor de mentira que hace lo mismo que
 * el de verdad: aplica en orden, no duplica un id y rechaza lo que no corresponde.
 */

const inicial = nuevo();
const HORA = inicial.ahora + MINUTO;
let numero = 0;
const comando = (c: Pick<Comando, "tipo" | "datos">, local: LocalId = 2): Comando =>
  ({ ...c, id: `00000000-0000-4000-8000-${String(++numero).padStart(12, "0")}`, hora: HORA + numero * MINUTO, local }) as Comando;
const carga = (patente: string) => comando({ tipo: "cargarAuto", datos: { ...DATOS, patente } });
const patentes = (e: Estado | null) => (e?.lavados ?? []).filter((l) => l.id.startsWith("0000")).map((l) => l.patente);

class Servidor implements Red {
  estado: Estado = inicial;
  seq = 0;
  hechos = new Map<string, Resultado>();
  recibidos: string[] = [];
  caido = false;
  sesion = true;
  /** De quién es la cookie mientras haya sesión. */
  usuario = "usr-1";
  claves: Record<string, { usuario: string; rol: Rol }> = {};
  salidas = 0;
  /** Guarda pero la respuesta no llega (se cortó a la vuelta). */
  cortarRespuesta = false;
  rechazarLote = false;
  /** Un `POST` con alguno de estos ids contesta 500 (un comando que el servidor no puede guardar todavía). */
  fallaCon = new Set<string>();
  /** Como el de verdad: cada rol recibe su parte (el encargado, sin lo del dueño ni del otro local). */
  proyectar = false;
  /** `quien` contesta 401 (Better Auth con la cookie vencida) en vez de `null`. */
  quien401 = false;
  /** La sesión es de un usuario sin perfil: `/api/*` contesta 403 `sin_perfil`. */
  sinPerfil = false;
  /** Better Auth contesta 429 (el límite de intentos). */
  limitado = false;
  /** Cuántas veces se preguntó quién tiene la sesión. */
  preguntas = 0;

  constructor(public rol: Rol = 2) {}

  private revisar() {
    if (this.caido) throw new TypeError("Failed to fetch");
    if (!this.sesion) throw new SinSesion();
    if (this.sinPerfil) throw new SinPerfil();
  }

  aplicar(c: Comando): Resultado {
    const previo = this.hechos.get(c.id);
    if (previo) return previo;
    const r = intentar(this.estado, c);
    this.seq += 1;
    const resultado = r.ok ? { id: c.id, aceptada: true, motivo: null, seq: this.seq } : { id: c.id, aceptada: false, motivo: r.motivo, seq: this.seq };
    if (r.ok) this.estado = r.estado;
    this.hechos.set(c.id, resultado);
    return resultado;
  }

  /** Cuántos comandos llegó en cada `POST`. */
  lotes: number[] = [];
  async enviar(comandos: Comando[]) {
    this.revisar();
    this.lotes.push(comandos.length);
    if (this.rechazarLote) throw new LoteRechazado("El servidor no aceptó estos cambios.");
    if (comandos.some((c) => this.fallaCon.has(c.id))) throw new FallaDelServidor(500);
    this.recibidos.push(...comandos.map((c) => c.id));
    const resultados = comandos.map((c) => this.aplicar(c));
    if (this.cortarRespuesta) throw new TypeError("Failed to fetch");
    return resultados;
  }

  async quien() {
    this.preguntas += 1;
    if (this.caido) throw new TypeError("Failed to fetch");
    if (this.quien401) throw new SinSesion();
    return this.sesion ? this.usuario : null;
  }

  async entrar(email: string, clave: string) {
    if (this.caido) throw new TypeError("Failed to fetch");
    if (this.limitado) throw new DemasiadosIntentos();
    const cuenta = this.claves[`${email}:${clave}`];
    if (!cuenta) return null;
    this.sesion = true;
    this.usuario = cuenta.usuario;
    this.rol = cuenta.rol;
    return cuenta.usuario;
  }

  async salir() {
    if (this.caido) throw new TypeError("Failed to fetch");
    this.sesion = false;
    this.salidas += 1;
  }

  ultimoAceptado() {
    return Math.max(0, ...[...this.hechos.values()].filter((r) => r.aceptada).map((r) => r.seq));
  }

  /** Lo que pidió el equipo la última vez. */
  pedidos: unknown[] = [];
  async traer(desde: { seq: number; rol: Rol; usuario: string } | number | null): Promise<Base | null> {
    this.revisar();
    this.pedidos.push(desde);
    const seq = this.ultimoAceptado();
    // Como el servidor: 204 solo si la base del equipo es de este mismo usuario y rol.
    const mismo = typeof desde === "number" || (desde !== null && desde.rol === this.rol && desde.usuario === this.usuario);
    const desdeSeq = typeof desde === "number" ? desde : desde?.seq;
    if (desdeSeq !== undefined && mismo && seq <= desdeSeq) return null;
    return { seq, rol: this.rol, estado: this.proyectar ? proyeccion(this.estado, this.rol) : this.estado };
  }
}

class EnMemoria implements Guardado {
  constructor(public cola: Cola | null = null) {}
  async leer() {
    return this.cola === null ? null : (JSON.parse(JSON.stringify(this.cola)) as Cola);
  }
  async guardar(c: Cola) {
    this.cola = JSON.parse(JSON.stringify(c)) as Cola;
  }
  async borrar() {
    this.cola = null;
  }
}

/** Los reintentos que pidió el motor: se corren a mano, sin esperar. */
class Reloj {
  esperas: number[] = [];
  private pendiente: (() => void) | null = null;
  programar = (fn: () => void, ms: number) => {
    this.esperas.push(ms);
    this.pendiente = fn;
  };
  async correr() {
    const fn = this.pendiente;
    this.pendiente = null;
    fn?.();
    await new Promise((r) => setTimeout(r, 0));
  }
}

function armar(servidor = new Servidor(), guardado: Guardado = new EnMemoria(), reloj = new Reloj()) {
  const rechazos: string[] = [];
  const sync = crearSincronizador({ red: servidor, guardado, alRechazar: (rs) => rechazos.push(...rs.map((r) => r.motivo)), programar: reloj.programar });
  return { servidor, guardado: guardado as EnMemoria, sync, rechazos, reloj };
}

describe("arranque", () => {
  it("con sesión trae el estado del servidor y queda en modo servidor, con el rol de la sesión", async () => {
    const { sync, servidor } = armar(new Servidor(1));
    await sync.iniciar();
    expect(sync.foto()).toMatchObject({ modo: "servidor", rol: 1, conectado: true, guardando: false, pendientes: 0 });
    expect(sync.foto().estado).toBe(servidor.estado);
  });

  it("sin sesión pide entrar con mail y clave", async () => {
    const servidor = new Servidor();
    servidor.sesion = false;
    const { sync } = armar(servidor);
    await sync.iniciar();
    expect(sync.foto()).toMatchObject({ modo: "entrar", estado: null, rol: null });
  });

  it("sin internet y sin nada guardado, espera cargando (nunca la demo) y vuelve a probar sola, cada vez esperando más", async () => {
    const servidor = new Servidor(1);
    servidor.caido = true;
    const { sync, reloj } = armar(servidor);
    await sync.iniciar();
    expect(sync.foto()).toMatchObject({ modo: "cargando", estado: null, conectado: false });
    expect(textoDeConexion(sync.foto())).toBe("Sin conexión");
    await reloj.correr();
    await reloj.correr();
    expect(reloj.esperas).toEqual([1000, 2000, 4000]);
    expect(sync.foto().modo).toBe("cargando");

    servidor.caido = false;
    await reloj.correr();
    expect(sync.foto()).toMatchObject({ modo: "servidor", rol: 1, conectado: true });
    expect(sync.foto().estado).toBe(servidor.estado);
  });

  it("el techo de la espera es 30 segundos", async () => {
    const servidor = new Servidor();
    servidor.caido = true;
    const { sync, reloj } = armar(servidor);
    await sync.iniciar();
    for (let i = 0; i < 7; i++) await reloj.correr();
    expect(reloj.esperas.slice(-3)).toEqual([30_000, 30_000, 30_000]);
  });

  it("si lo guardado en el equipo es de otro usuario, se descarta y nunca se manda", async () => {
    const servidor = new Servidor();
    const guardado = new EnMemoria();
    const primero = armar(servidor, guardado);
    await primero.sync.iniciar();
    servidor.caido = true;
    primero.sync.hacer(carga("AB123CD"));
    await primero.sync.sincronizar();

    // Recargó la pestaña con la cookie de otra persona.
    servidor.caido = false;
    servidor.usuario = "usr-2";
    const segundo = armar(servidor, guardado);
    await segundo.sync.iniciar();
    await segundo.sync.sincronizar();
    expect(servidor.recibidos).toEqual([]);
    expect(segundo.sync.foto()).toMatchObject({ modo: "servidor", pendientes: 0 });
    expect(guardado.cola).toMatchObject({ usuario: "usr-2", pendientes: [] });
  });

  it("sin internet pero con lo guardado en el equipo, arranca con eso y sus pendientes", async () => {
    const servidor = new Servidor();
    const guardado = new EnMemoria();
    const primero = armar(servidor, guardado);
    await primero.sync.iniciar();
    servidor.caido = true;
    primero.sync.hacer(carga("AB123CD"));
    await primero.sync.sincronizar();

    // Se recargó la pestaña sin internet.
    const segundo = armar(servidor, guardado);
    await segundo.sync.iniciar();
    expect(segundo.sync.foto()).toMatchObject({ modo: "servidor", conectado: false, pendientes: 1 });
    expect(patentes(segundo.sync.foto().estado)).toEqual(["AB123CD"]);
  });
});

describe("sin conexión", () => {
  it("lo que se hace se ve al instante, queda en cola (guardada en el equipo) y dice cuántos faltan", async () => {
    const { sync, servidor, guardado } = armar();
    await sync.iniciar();
    servidor.caido = true;
    sync.hacer(carga("AB123CD"));
    sync.hacer(carga("AC456DE"));
    await sync.sincronizar();
    expect(sync.foto()).toMatchObject({ conectado: false, guardando: false, pendientes: 2 });
    expect(patentes(sync.foto().estado)).toEqual(["AB123CD", "AC456DE"]);
    expect(guardado.cola?.pendientes.map((p) => p.comando.datos)).toEqual([expect.objectContaining({ patente: "AB123CD" }), expect.objectContaining({ patente: "AC456DE" })]);
    expect(textoDeConexion(sync.foto())).toBe("Sin conexión · 2 pendientes");
  });

  it("al volver internet manda la cola en orden, una sola vez, y queda al día", async () => {
    const { sync, servidor } = armar();
    await sync.iniciar();
    servidor.caido = true;
    const cs = [carga("AB123CD"), carga("AC456DE"), carga("AD789FG")];
    cs.forEach((c) => sync.hacer(c));
    await sync.sincronizar();
    expect(servidor.recibidos).toEqual([]);

    servidor.caido = false;
    await Promise.all([sync.sincronizar(), sync.sincronizar()]);
    expect(servidor.recibidos).toEqual(cs.map((c) => c.id));
    expect(sync.foto()).toMatchObject({ conectado: true, pendientes: 0 });
    expect(sync.foto().estado).toBe(servidor.estado);
    expect(textoDeConexion(sync.foto())).toBeNull();
  });

  it("si el servidor lo guardó pero la respuesta no llegó, reenviarlo no lo duplica", async () => {
    const { sync, servidor } = armar();
    await sync.iniciar();
    servidor.cortarRespuesta = true;
    sync.hacer(carga("AB123CD"));
    await sync.sincronizar();
    expect(sync.foto()).toMatchObject({ conectado: false, pendientes: 1 });

    servidor.cortarRespuesta = false;
    await sync.sincronizar();
    expect(patentes(servidor.estado)).toEqual(["AB123CD"]);
    expect(patentes(sync.foto().estado)).toEqual(["AB123CD"]);
    expect(sync.foto().pendientes).toBe(0);
  });
});

describe("respuesta del servidor", () => {
  it("lo aceptado sigue a la vista aunque todavía no llegó el estado nuevo, y no se cuenta como pendiente", async () => {
    const servidor = new Servidor();
    const { sync } = armar(servidor);
    await sync.iniciar();
    const traer = servidor.traer.bind(servidor);
    servidor.traer = async () => {
      throw new TypeError("Failed to fetch");
    };
    sync.hacer(carga("AB123CD"));
    await sync.sincronizar();
    expect(sync.foto().pendientes).toBe(0);
    expect(patentes(sync.foto().estado)).toEqual(["AB123CD"]);

    servidor.traer = traer;
    await sync.sincronizar();
    expect(sync.foto().estado).toBe(servidor.estado);
  });

  it("lo rechazado se saca de la cola y de la vista, y avisa el motivo", async () => {
    const { sync, servidor, rechazos } = armar();
    await sync.iniciar();
    const listo = carga("AB123CD");
    servidor.aplicar(listo);
    servidor.aplicar(comando({ tipo: "pasarASecado", datos: { lavadoId: listo.id } }));
    servidor.aplicar(comando({ tipo: "marcarListo", datos: { lavadoId: listo.id, avisar: false } }));
    await sync.traer();
    // Otro equipo lo cobró primero.
    servidor.aplicar(comando({ tipo: "cobrar", datos: { lavadoId: listo.id, medio: "efectivo" } }));
    sync.hacer(comando({ tipo: "cobrar", datos: { lavadoId: listo.id, medio: "debito" } }));
    await sync.sincronizar();
    expect(rechazos).toEqual(["Ya no corresponde: el dato cambió en otro equipo."]);
    expect(sync.foto().pendientes).toBe(0);
    expect(sync.foto().estado?.lavados.find((l) => l.id === listo.id)?.cobro?.medio).toBe("efectivo");
  });

  it("si el servidor rechaza el lote entero (400/403), se saca para no trabar la cola", async () => {
    const { sync, servidor, rechazos } = armar();
    await sync.iniciar();
    servidor.rechazarLote = true;
    sync.hacer(carga("AB123CD"));
    await sync.sincronizar();
    expect(rechazos).toEqual(["El servidor no aceptó estos cambios."]);
    expect(sync.foto().pendientes).toBe(0);
    expect(patentes(sync.foto().estado)).toEqual([]);
  });

  it(`con el servidor fallando (500) y más de ${MAX_LOTE} pendientes: un solo envío por vuelta, sin otra vuelta enseguida, esperando cada vez más (hasta 30 s)`, async () => {
    const { sync, servidor, reloj } = armar();
    await sync.iniciar();
    servidor.caido = true;
    const cs = Array.from({ length: MAX_LOTE + 30 }, (_, i) => comando({ tipo: "agregarCuenta", datos: { nombre: `Cuenta ${i}` } }));
    cs.forEach((c) => sync.hacer(c));
    await sync.sincronizar();
    servidor.caido = false;
    reloj.esperas = []; // Lo de sin internet no cuenta.
    cs.forEach((c) => servidor.fallaCon.add(c.id));
    await Promise.all([sync.sincronizar(), sync.sincronizar()]);
    // Mientras espera, ni lo nuevo ni el sondeo mandan nada.
    sync.hacer(carga("AZ999ZZ"));
    await sync.sincronizar();
    expect(servidor.lotes).toEqual([MAX_LOTE]);
    for (let i = 0; i < 6; i++) await reloj.correr();
    expect(servidor.lotes).toEqual(Array(7).fill(MAX_LOTE));
    expect(reloj.esperas).toEqual([1000, 2000, 4000, 8000, 16_000, 30_000, 30_000]);

    servidor.fallaCon.clear();
    await reloj.correr();
    expect(servidor.recibidos.slice(0, cs.length)).toEqual(cs.map((c) => c.id));
    expect(sync.foto().pendientes).toBe(0);
  });

  it("lo que depende de un cambio cuyo lote sigue fallando (500) nunca sale antes que él ni se rechaza; al volver el servidor entra todo en orden", async () => {
    const { sync, servidor, reloj, rechazos } = armar();
    await sync.iniciar();
    const auto = carga("AB123CD");
    // Secar es obligatorio (reunión en Alvear): «A secado» antes de «Listo».
    const seco = comando({ tipo: "pasarASecado", datos: { lavadoId: auto.id } });
    const listo = comando({ tipo: "marcarListo", datos: { lavadoId: auto.id, avisar: false } });
    const cobro = comando({ tipo: "cobrar", datos: { lavadoId: auto.id, medio: "efectivo" } });
    servidor.fallaCon.add(auto.id);
    sync.hacer(auto);
    await sync.sincronizar();
    for (let i = 0; i < 2; i++) await reloj.correr();
    expect(textoDeConexion(sync.foto())).toBe("Un cambio no se pudo guardar todavía. Se sigue intentando.");
    [seco, listo, cobro].forEach((c) => sync.hacer(c));
    await reloj.correr();
    expect(servidor.recibidos).toEqual([]);
    expect(textoDeConexion(sync.foto())).toBe("4 cambios no se pudieron guardar todavía. Se sigue intentando.");
    servidor.fallaCon.clear();
    await reloj.correr();
    expect(servidor.recibidos).toEqual([auto.id, seco.id, listo.id, cobro.id]);
    expect(rechazos).toEqual([]);
    expect(textoDeConexion(sync.foto())).toBeNull();
    expect(servidor.estado.lavados.find((l) => l.id === auto.id)?.cobro?.medio).toBe("efectivo");
  });

  it("lo pendiente se vuelve a aplicar sobre un estado más nuevo del servidor (lo que hizo otro equipo)", async () => {
    const { sync, servidor } = armar();
    await sync.iniciar();
    servidor.caido = true;
    sync.hacer(carga("AB123CD"));
    await sync.sincronizar();

    servidor.caido = false;
    servidor.aplicar(carga("AZ999ZZ"));
    // Llega lo del otro equipo, pero el envío propio todavía no salió.
    const enviar = servidor.enviar.bind(servidor);
    servidor.enviar = async () => {
      throw new TypeError("Failed to fetch");
    };
    await sync.sincronizar();
    servidor.enviar = enviar;
    expect(sync.foto().pendientes).toBe(1);
    await sync.traer();
    expect(patentes(sync.foto().estado)).toEqual(["AZ999ZZ", "AB123CD"]);
  });
});

describe("entrar y salir (S3)", () => {
  /** Uno que estaba trabajando sin internet y le quedó un auto sin mandar. */
  async function conUnPendiente() {
    const servidor = new Servidor(1);
    servidor.claves = { "uno@lavadero.test:clave-uno-123": { usuario: "usr-1", rol: 1 }, "dos@lavadero.test:clave-dos-456": { usuario: "usr-2", rol: 2 } };
    const armado = armar(servidor);
    await armado.sync.iniciar();
    servidor.caido = true;
    const pendiente = carga("AB123CD");
    armado.sync.hacer(pendiente);
    await armado.sync.sincronizar();
    servidor.caido = false;
    return { ...armado, pendiente };
  }

  it("con mail y clave correctos entra y trae el estado de su rol", async () => {
    const servidor = new Servidor();
    servidor.sesion = false;
    servidor.claves = { "dos@lavadero.test:clave-dos-456": { usuario: "usr-2", rol: 2 } };
    const { sync } = armar(servidor);
    await sync.iniciar();
    expect(await sync.entrar("dos@lavadero.test", "clave-dos-456")).toBeNull();
    expect(sync.foto()).toMatchObject({ modo: "servidor", rol: 2, conectado: true });
    expect(sync.foto().estado).toBe(servidor.estado);
  });

  it("con la clave equivocada dice «Mail o clave incorrectos.» y sigue en «Entrar»", async () => {
    const servidor = new Servidor();
    servidor.sesion = false;
    servidor.claves = { "dos@lavadero.test:clave-dos-456": { usuario: "usr-2", rol: 2 } };
    const { sync } = armar(servidor);
    await sync.iniciar();
    expect(await sync.entrar("dos@lavadero.test", "otra")).toBe("Mail o clave incorrectos.");
    expect(sync.foto()).toMatchObject({ modo: "entrar", estado: null });
  });

  it("sin internet no puede entrar y lo dice", async () => {
    const servidor = new Servidor();
    servidor.sesion = false;
    const { sync } = armar(servidor);
    await sync.iniciar();
    servidor.caido = true;
    expect(await sync.entrar("dos@lavadero.test", "clave-dos-456")).toBe("No se pudo entrar. Revisá la conexión.");
    expect(sync.foto().modo).toBe("entrar");
  });

  it("si la sesión se vence (401) vuelve a «Entrar» y lo pendiente queda guardado", async () => {
    const { sync, servidor, guardado, pendiente } = await conUnPendiente();
    servidor.sesion = false;
    await sync.sincronizar();
    expect(sync.foto()).toMatchObject({ modo: "entrar", pendientes: 1 });
    expect(servidor.recibidos).toEqual([]);
    expect(guardado.cola?.pendientes.map((p) => p.comando.id)).toEqual([pendiente.id]);
  });

  it("si vuelve a entrar el mismo usuario, manda lo que le había quedado pendiente", async () => {
    const { sync, servidor, pendiente } = await conUnPendiente();
    servidor.sesion = false;
    await sync.sincronizar();
    expect(await sync.entrar("uno@lavadero.test", "clave-uno-123")).toBeNull();
    expect(servidor.recibidos).toEqual([pendiente.id]);
    expect(sync.foto()).toMatchObject({ modo: "servidor", pendientes: 0 });
  });

  it("si entra otro usuario, lo pendiente del anterior se descarta y nunca se manda", async () => {
    const { sync, servidor, guardado } = await conUnPendiente();
    servidor.sesion = false;
    await sync.sincronizar();
    expect(await sync.entrar("dos@lavadero.test", "clave-dos-456")).toBeNull();
    await sync.sincronizar();
    expect(servidor.recibidos).toEqual([]);
    expect(sync.foto()).toMatchObject({ modo: "servidor", rol: 2, pendientes: 0 });
    expect(guardado.cola).toMatchObject({ usuario: "usr-2", pendientes: [] });
  });

  it("salir cierra la sesión, borra la cola y el estado guardados en el equipo y vuelve a «Entrar»", async () => {
    const { sync, servidor, guardado } = await conUnPendiente();
    await sync.salir();
    expect(servidor.salidas).toBe(1);
    expect(guardado.cola).toBeNull();
    expect(sync.foto()).toMatchObject({ modo: "entrar", estado: null, rol: null, pendientes: 0 });

    // El que entra después (aunque sea el mismo) no manda nada del anterior.
    expect(await sync.entrar("uno@lavadero.test", "clave-uno-123")).toBeNull();
    await sync.sincronizar();
    expect(servidor.recibidos).toEqual([]);
  });

  it("si se cerró la sesión pero no se pudo borrar el equipo: sale igual, lo avisa aparte y lo del anterior no se manda", async () => {
    const servidor = new Servidor(1);
    servidor.claves = { "uno@lavadero.test:clave-uno-123": { usuario: "usr-1", rol: 1 } };
    class NoBorra extends EnMemoria {
      async borrar() {
        throw new DOMException("UnknownError");
      }
    }
    const guardado = new NoBorra();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { sync } = armar(servidor, guardado);
      await sync.iniciar();
      servidor.caido = true;
      sync.hacer(carga("AB123CD"));
      await sync.sincronizar();
      servidor.caido = false;

      await expect(sync.salir()).resolves.toBeUndefined();
      expect(servidor.salidas).toBe(1);
      expect(sync.foto()).toMatchObject({ modo: "entrar", estado: null, pendientes: 0, sinBorrarEnEquipo: true });
      expect(error).toHaveBeenCalled();

      // Vuelve a entrar en la misma pestaña: lo del que salió no se manda, y el aviso se va.
      expect(await sync.entrar("uno@lavadero.test", "clave-uno-123")).toBeNull();
      await sync.sincronizar();
      expect(servidor.recibidos).toEqual([]);
      expect(sync.foto()).toMatchObject({ modo: "servidor", pendientes: 0, sinBorrarEnEquipo: false });
    } finally {
      error.mockRestore();
    }
  });

  it("si no se pudo cerrar la sesión (sin internet), no borra nada", async () => {
    const { sync, servidor, guardado } = await conUnPendiente();
    servidor.caido = true;
    await expect(sync.salir()).rejects.toThrow();
    expect(guardado.cola?.pendientes).toHaveLength(1);
    expect(sync.foto()).toMatchObject({ modo: "servidor", pendientes: 1 });
  });

  it("429 al entrar (el límite de intentos): «Demasiados intentos. Esperá un minuto y probá de nuevo.»", async () => {
    const servidor = new Servidor();
    servidor.sesion = false;
    servidor.limitado = true;
    const { sync } = armar(servidor);
    await sync.iniciar();
    expect(await sync.entrar("dos@lavadero.test", "clave-dos-456")).toBe("Demasiados intentos. Esperá un minuto y probá de nuevo.");
    expect(DEMASIADOS_INTENTOS).toBe("Demasiados intentos. Esperá un minuto y probá de nuevo.");
    expect(sync.foto().modo).toBe("entrar");
  });

  it("entró pero no se pudo traer el estado (5xx): dice por qué, vuelve a probar sola esperando más y, cuando anda, muestra el estado", async () => {
    const servidor = new Servidor();
    servidor.sesion = false;
    servidor.claves = { "dos@lavadero.test:clave-dos-456": { usuario: "usr-2", rol: 2 } };
    const traer = servidor.traer.bind(servidor);
    servidor.traer = async () => {
      throw new Error("El servidor contestó 503.");
    };
    const { sync, reloj } = armar(servidor);
    await sync.iniciar();
    expect(await sync.entrar("dos@lavadero.test", "clave-dos-456")).toBeNull();
    expect(sync.foto()).toMatchObject({ modo: "servidor", estado: null, problema: "No se pudieron traer los datos (El servidor contestó 503.). Se vuelve a probar sola." });
    await reloj.correr();
    expect(reloj.esperas).toEqual([1000, 2000]);
    expect(sync.foto().problema).not.toBeNull();

    servidor.traer = traer;
    await reloj.correr();
    expect(sync.foto()).toMatchObject({ modo: "servidor", rol: 2, problema: null });
    expect(sync.foto().estado).toBe(servidor.estado);
  });

  it("entró sin internet para traer el estado: lo dice con «Revisá la conexión»", async () => {
    const servidor = new Servidor();
    servidor.sesion = false;
    servidor.claves = { "dos@lavadero.test:clave-dos-456": { usuario: "usr-2", rol: 2 } };
    servidor.traer = async () => {
      throw new TypeError("Failed to fetch");
    };
    const { sync } = armar(servidor);
    await sync.iniciar();
    expect(await sync.entrar("dos@lavadero.test", "clave-dos-456")).toBeNull();
    expect(sync.foto().problema).toBe("No se pudieron traer los datos. Revisá la conexión; se vuelve a probar sola.");
  });

  it("una cuenta sin perfil: «Tu usuario no tiene un local asignado…», sin reintentar, y puede salir", async () => {
    const servidor = new Servidor();
    servidor.sesion = false;
    servidor.sinPerfil = true;
    servidor.claves = { "nadie@lavadero.test:clave": { usuario: "usr-9", rol: 2 } };
    const { sync, reloj } = armar(servidor);
    await sync.iniciar();
    expect(await sync.entrar("nadie@lavadero.test", "clave")).toBeNull();
    expect(sync.foto()).toMatchObject({ modo: "sinLocal", estado: null, rol: null, conectado: true });
    expect(SIN_LOCAL).toBe("Tu usuario no tiene un local asignado. Pedile al dueño que te lo asigne.");
    expect(reloj.esperas).toEqual([]);
    await sync.salir();
    expect(servidor.salidas).toBe(1);
    expect(sync.foto().modo).toBe("entrar");
  });

  /** Una respuesta que llega cuando el test quiere. */
  function demorar<T>(fn: () => Promise<T>) {
    let soltar = () => {};
    const llega = new Promise<void>((r) => (soltar = r));
    return { soltar, fn: async () => (await llega, fn()) };
  }

  it("«Salir» con un auto recién cargado que todavía se está mandando: espera a que llegue y no hay nada que avisar", async () => {
    const servidor = new Servidor(1);
    const { sync } = armar(servidor);
    await sync.iniciar();
    const enviar = servidor.enviar.bind(servidor);
    const demora = demorar(() => Promise.resolve());
    servidor.enviar = async (cs) => (await demora.fn(), enviar(cs));
    const auto = carga("AB123CD");
    sync.hacer(auto);
    expect(sync.foto().pendientes).toBe(1);

    const pendientes = sync.pendientesAlSalir();
    demora.soltar();
    expect(await pendientes).toBe(0);
    expect(servidor.recibidos).toEqual([auto.id]);
    expect(avisoAlSalir(await pendientes)).toBeNull();
  });

  it("«Salir» sin internet con un pendiente: lo intenta mandar, no puede y quedan para avisar", async () => {
    const { sync, servidor } = await conUnPendiente();
    servidor.caido = true;
    expect(await sync.pendientesAlSalir()).toBe(1);
    expect(servidor.recibidos).toEqual([]);
  });

  it("«Salir» con el envío colgado: no espera para siempre; al vencer el plazo cuenta lo que sigue pendiente", async () => {
    const { sync, servidor } = await conUnPendiente();
    servidor.enviar = () => new Promise(() => {});
    const inicio = Date.now();
    expect(await sync.pendientesAlSalir(30)).toBe(1);
    expect(Date.now() - inicio).toBeLessThan(1000);
  });

  it("«Salir» con el envío colgado y volver a entrar (el mismo u otro): lo nuevo sale enseguida, sin esperar detrás del pedido colgado (revisión R4-004)", async () => {
    for (const [email, clave] of [["uno@lavadero.test", "clave-uno-123"], ["dos@lavadero.test", "clave-dos-456"]]) {
      const { sync, servidor } = await conUnPendiente();
      const enviar = servidor.enviar.bind(servidor);
      servidor.enviar = () => new Promise(() => {});
      expect(await sync.pendientesAlSalir(30)).toBe(1);
      await sync.salir();
      servidor.enviar = enviar;
      const aTiempo = <T,>(p: Promise<T>) => Promise.race([p, new Promise<"colgado">((listo) => setTimeout(() => listo("colgado"), 300))]);
      expect(await aTiempo(sync.entrar(email, clave))).toBeNull();
      const auto = carga("CD456EF");
      sync.hacer(auto);
      expect(await aTiempo(sync.sincronizar())).toBeUndefined();
      expect(servidor.recibidos).toEqual([auto.id]);
      expect(sync.foto()).toMatchObject({ modo: "servidor", pendientes: 0 });
    }
  });

  it("«Salir» tocado dos veces: un solo flujo (una pregunta, un cierre de sesión), con «Saliendo…» mientras dura", async () => {
    const { sync, servidor } = await conUnPendiente();
    servidor.enviar = () => new Promise(() => {});
    const preguntas: string[] = [];
    const estados: boolean[] = [];
    const salida = crearSalida({
      pendientes: () => sync.pendientesAlSalir(30),
      confirmar: (aviso) => (preguntas.push(aviso), true),
      salir: () => sync.salir(),
      alCambiar: (saliendo) => estados.push(saliendo),
    });
    const [a, b] = [salida(), salida()];
    expect(await a).toBe("salio");
    expect(await b).toBe("salio");
    expect(preguntas).toEqual(["Hay 1 cambio sin guardar. Si salís ahora se pierde."]);
    expect(servidor.salidas).toBe(1);
    expect(estados).toEqual([true, false]);
    expect(sync.foto().modo).toBe("entrar");
  });

  it("«Salir»: si no confirma, se queda; si algo falla (aunque sea la cuenta de pendientes), no sale y lo dice; y se puede volver a intentar", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const estados: boolean[] = [];
    let salidas = 0;
    const armarSalida = (pendientes: () => Promise<number>, salir: () => Promise<void>, confirmar = () => false) =>
      crearSalida({ pendientes, confirmar, salir: () => (salidas++, salir()), alCambiar: (s) => estados.push(s) });

    expect(await armarSalida(async () => 2, async () => {})()).toBe("sigue");
    expect(salidas).toBe(0);
    expect(await armarSalida(() => Promise.reject(new Error("rota")), async () => {})()).toBe("error");
    expect(salidas).toBe(0);
    const conRed = armarSalida(async () => 0, () => Promise.reject(new TypeError("Failed to fetch")));
    expect(await conRed()).toBe("error");
    expect(salidas).toBe(1);
    // Terminó (con error): el botón vuelve a andar.
    expect(await conRed()).toBe("error");
    expect(salidas).toBe(2);
    expect(estados).toEqual([true, false, true, false, true, false, true, false]);
    expect(error).toHaveBeenCalledTimes(3);
    error.mockRestore();
  });

  it("si «Salir» termina mientras se preguntaba quién tiene la sesión, la respuesta vieja no lo vuelve a meter: queda en «Entrar»", async () => {
    const { sync, servidor } = await conUnPendiente();
    const quien = servidor.quien.bind(servidor);
    // La pregunta salió con la cookie de antes: contesta que es usr-1 aunque llegue después de salir.
    const demora = demorar(() => Promise.resolve("usr-1"));
    servidor.quien = () => demora.fn();
    const vuelta = sync.sincronizar();
    await sync.salir();
    const modos: string[] = [];
    sync.suscribir(() => modos.push(sync.foto().modo));
    servidor.quien = quien;
    demora.soltar();
    await vuelta;
    expect(sync.foto()).toMatchObject({ modo: "entrar", estado: null, rol: null, pendientes: 0 });
    // Ni un instante adentro otra vez.
    expect(modos.filter((m) => m !== "entrar")).toEqual([]);
    expect(servidor.recibidos).toEqual([]);
  });

  it("avisoAlSalir: con cambios sin mandar avisa cuántos se pierden; sin pendientes, nada", () => {
    expect(avisoAlSalir(0)).toBeNull();
    expect(avisoAlSalir(1)).toBe("Hay 1 cambio sin guardar. Si salís ahora se pierde.");
    expect(avisoAlSalir(3)).toBe("Hay 3 cambios sin guardar. Si salís ahora se pierden.");
  });
});

describe("textoDeConexion", () => {
  const foto = (cambio: Partial<{ conectado: boolean; guardando: boolean; pendientes: number }>) => ({ conectado: true, guardando: false, pendientes: 0, ...cambio });
  it("sin conexión dice cuántos faltan; guardando, «Guardando…»; al día, nada", () => {
    expect(textoDeConexion(foto({ conectado: false, pendientes: 1 }))).toBe("Sin conexión · 1 pendiente");
    expect(textoDeConexion(foto({ conectado: false, pendientes: 3 }))).toBe("Sin conexión · 3 pendientes");
    expect(textoDeConexion(foto({ conectado: false }))).toBe("Sin conexión");
    expect(textoDeConexion(foto({ guardando: true, pendientes: 1 }))).toBe("Guardando…");
    expect(textoDeConexion(foto({ pendientes: 1 }))).toBe("Guardando…");
    expect(textoDeConexion(foto({}))).toBeNull();
  });
  it("con un cambio que el servidor no puede guardar todavía, lo dice (y sin conexión, eso primero)", () => {
    expect(textoDeConexion({ ...foto({ pendientes: 2 }), trabados: 1 })).toBe("Un cambio no se pudo guardar todavía. Se sigue intentando.");
    expect(textoDeConexion({ ...foto({ pendientes: 2, guardando: true }), trabados: 2 })).toBe("2 cambios no se pudieron guardar todavía. Se sigue intentando.");
    expect(textoDeConexion({ ...foto({ conectado: false, pendientes: 2 }), trabados: 1 })).toBe("Sin conexión · 2 pendientes");
  });
});

describe("otra cuenta en el mismo equipo (revisión T3)", () => {
  /** El dueño usó el equipo: queda su estado completo guardado (con un pendiente sin mandar). */
  async function delDueno() {
    const servidor = new Servidor("dueno");
    servidor.usuario = "usr-dueno";
    servidor.proyectar = true;
    servidor.estado = { ...inicial, chatDueno: [{ id: "m1", de: "bot", texto: "Reporte", hora: 0 }] };
    servidor.aplicar(carga("AB123CD"));
    const guardado = new EnMemoria();
    const dueno = armar(servidor, guardado);
    await dueno.sync.iniciar();
    expect(guardado.cola?.base?.rol).toBe("dueno");
    servidor.caido = true;
    dueno.sync.hacer(carga("AZ999ZZ"));
    await dueno.sync.sincronizar();
    servidor.caido = false;
    return { servidor, guardado };
  }
  /** Lo del dueño o del otro local que un encargado de L1 nunca puede ver. */
  function sinNadaDelDueno(foto: ReturnType<ReturnType<typeof armar>["sync"]["foto"]>) {
    expect(foto.rol).toBe(1);
    expect(foto.estado?.chatDueno).toEqual([]);
    expect(foto.estado?.lavados.every((l) => l.local === 1)).toBe(true);
    expect(foto.estado?.locales[2].catalogo.servicios).toEqual([]);
  }
  const comoEncargado = (servidor: Servidor) => {
    servidor.usuario = "usr-enc1";
    servidor.rol = 1;
  };

  it("entra un encargado con su cookie (aunque el servidor contestaría 204): nunca ve la base del dueño", async () => {
    const { servidor, guardado } = await delDueno();
    comoEncargado(servidor);
    const enc = armar(servidor, guardado);
    await enc.sync.iniciar();
    sinNadaDelDueno(enc.sync.foto());
    expect(servidor.recibidos).toEqual([]);
  });

  it("entra un encargado por «Entrar» después de vencerse la sesión del dueño: nunca ve la base del dueño", async () => {
    const { servidor, guardado } = await delDueno();
    servidor.sesion = false;
    servidor.claves = { "l1@lavadero.test:clave": { usuario: "usr-enc1", rol: 1 } };
    const enc = armar(servidor, guardado);
    await enc.sync.iniciar();
    expect(enc.sync.foto()).toMatchObject({ modo: "entrar", estado: null, rol: null });
    expect(await enc.sync.entrar("l1@lavadero.test", "clave")).toBeNull();
    sinNadaDelDueno(enc.sync.foto());
    expect(servidor.recibidos).toEqual([]);
  });

  it("arrancó sin internet con lo del dueño y vuelve con la cookie de un encargado: verifica quién es antes de mandar o mostrar", async () => {
    const { servidor, guardado } = await delDueno();
    servidor.caido = true;
    const pestana = armar(servidor, guardado);
    await pestana.sync.iniciar();
    expect(pestana.sync.foto()).toMatchObject({ modo: "servidor", conectado: false, pendientes: 1 });

    servidor.caido = false;
    comoEncargado(servidor);
    await pestana.sync.sincronizar();
    expect(servidor.recibidos).toEqual([]);
    sinNadaDelDueno(pestana.sync.foto());
    expect(guardado.cola).toMatchObject({ usuario: "usr-enc1", pendientes: [] });
  });

  it("al mismo usuario le cambiaron el rol: el equipo manda el rol de su base y el servidor le da el estado nuevo, no 204", async () => {
    const { servidor, guardado } = await delDueno();
    servidor.usuario = "usr-dueno";
    servidor.rol = 1;
    servidor.recibidos = [];
    const pestana = armar(servidor, guardado);
    await pestana.sync.iniciar();
    expect(servidor.pedidos.at(-1)).toMatchObject({ rol: "dueno", usuario: "usr-dueno" });
    sinNadaDelDueno(pestana.sync.foto());
  });

  it("401 al arrancar con una base guardada: va a «Entrar», nunca a «Sin conexión»", async () => {
    const { servidor, guardado } = await delDueno();
    servidor.quien401 = true;
    const pestana = armar(servidor, guardado);
    await pestana.sync.iniciar();
    expect(pestana.sync.foto()).toMatchObject({ modo: "entrar", estado: null, rol: null, conectado: true });
  });

  it("arrancó sin internet con una base y al volver la sesión está vencida (401): va a «Entrar» y no dice «Sin conexión»", async () => {
    const { servidor, guardado } = await delDueno();
    servidor.caido = true;
    const pestana = armar(servidor, guardado);
    await pestana.sync.iniciar();
    servidor.caido = false;
    servidor.sesion = false;
    servidor.quien401 = true;
    await pestana.sync.sincronizar();
    expect(pestana.sync.foto()).toMatchObject({ modo: "entrar", estado: null, conectado: true });
  });
});

describe("otra pestaña cambió de usuario (revisión T4)", () => {
  it("antes de mandar pregunta de quién es la sesión: si ahora es de otro, lo pendiente del anterior nunca se manda con esa cookie", async () => {
    const servidor = new Servidor(1);
    servidor.usuario = "usr-a";
    const { sync } = armar(servidor);
    await sync.iniciar();
    servidor.caido = true;
    sync.hacer(carga("AB123CD"));
    await sync.sincronizar();
    expect(sync.foto().pendientes).toBe(1);

    // En otra pestaña, A salió y entró B: la cookie ahora es de B.
    servidor.caido = false;
    servidor.usuario = "usr-b";
    servidor.rol = 2;
    await sync.sincronizar();
    expect(servidor.recibidos).toEqual([]);
    expect(sync.foto()).toMatchObject({ modo: "servidor", rol: 2, pendientes: 0 });
  });

  it("si en la otra pestaña salió y nadie entró, va a «Entrar» sin mandar nada", async () => {
    const servidor = new Servidor(1);
    const { sync } = armar(servidor);
    await sync.iniciar();
    servidor.caido = true;
    sync.hacer(carga("AB123CD"));
    await sync.sincronizar();
    servidor.caido = false;
    servidor.sesion = false;
    await sync.sincronizar();
    expect(servidor.recibidos).toEqual([]);
    expect(sync.foto()).toMatchObject({ modo: "entrar", pendientes: 1 });
  });

  it("con el mismo usuario, manda; sin nada pendiente, no pregunta de más", async () => {
    const servidor = new Servidor(1);
    const { sync } = armar(servidor);
    await sync.iniciar();
    const antes = servidor.preguntas;
    await sync.sincronizar();
    expect(servidor.preguntas).toBe(antes);
    sync.hacer(carga("AB123CD"));
    await sync.sincronizar();
    expect(servidor.recibidos).toHaveLength(1);
    expect(servidor.preguntas).toBeGreaterThan(antes);
  });
});

describe("avisoDeFallidas (revisión T3)", () => {
  it("al dueño le dice cuántos cambios no se pudieron aplicar; sin ninguno, nada", () => {
    const f = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `id-${i}`, seq: i + 1, tipo: "cobrar", motivo: "x" }));
    expect(avisoDeFallidas({ fallidas: undefined })).toBeNull();
    expect(avisoDeFallidas({ fallidas: [] })).toBeNull();
    expect(avisoDeFallidas({ fallidas: f(1) })).toBe("Hay 1 cambio que no se pudo aplicar.");
    expect(avisoDeFallidas({ fallidas: f(3) })).toBe("Hay 3 cambios que no se pudieron aplicar.");
  });
});

describe("una vuelta soltada al cambiar la sesión (revisión R3-001/R3-002)", () => {
  /** Un `POST` que queda en el aire hasta que el test lo suelta con lo que conteste. */
  function enElAire() {
    let llamado = () => {};
    const llego = new Promise<void>((r) => (llamado = r));
    let soltar: (fin: (cs: Comando[]) => Promise<Resultado[]>) => void = () => {};
    const suelto = new Promise<(cs: Comando[]) => Promise<Resultado[]>>((r) => (soltar = r));
    return { llego, soltar: (fin: (cs: Comando[]) => Promise<Resultado[]>) => soltar(fin), pedido: async (cs: Comando[]) => (llamado(), (await suelto)(cs)) };
  }
  const unRato = () => new Promise((r) => setTimeout(r, 0));

  for (const cambio of ["salir y entrar", "401 y entrar (sin salir)"] as const) {
    for (const fin of ["TiempoAgotado", "contesta bien"] as const) {
      it(`${cambio}; el POST viejo llega tarde (${fin}): la sesión nueva no cambia (estado, cola, contadores, espera) y no sale otro pedido`, async () => {
        const servidor = new Servidor(1);
        servidor.claves = { "uno@lavadero.test:clave-uno-123": { usuario: "usr-1", rol: 1 } };
        const { sync, reloj, guardado } = armar(servidor);
        await sync.iniciar();
        const enviar = servidor.enviar.bind(servidor);
        const viejo = enElAire();
        const nuevo = enElAire();
        const colgados = [viejo, nuevo];
        let posts = 0;
        servidor.enviar = (cs) => (posts++, (colgados.shift()?.pedido ?? enviar)(cs));

        sync.hacer(carga("AB123CD"));
        await viejo.llego;
        if (cambio === "salir y entrar") await sync.salir();
        else {
          servidor.sesion = false;
          await sync.traer();
          expect(sync.foto().modo).toBe("entrar");
        }
        // Después de salir no queda nada: el POST nuevo es lo que se hace después. Después del 401, lo que quedó pendiente.
        const entro = sync.entrar("uno@lavadero.test", "clave-uno-123");
        if (cambio === "salir y entrar") {
          expect(await entro).toBeNull();
          sync.hacer(carga("AC456DE"));
          await nuevo.llego;
        } else {
          await nuevo.llego;
          sync.hacer(carga("AC456DE"));
        }

        const foto = sync.foto();
        expect(foto).toMatchObject({ modo: "servidor", guardando: true, conectado: true, trabados: 0 });
        const antes = { posts, traidas: servidor.pedidos.length, esperas: [...reloj.esperas], cola: JSON.stringify(guardado.cola) };
        viejo.soltar(fin === "TiempoAgotado" ? () => Promise.reject(new TiempoAgotado()) : enviar);
        await unRato();
        expect(sync.foto()).toEqual(foto);
        expect({ posts, traidas: servidor.pedidos.length, esperas: reloj.esperas, cola: JSON.stringify(guardado.cola) }).toEqual(antes);

        // La vuelta nueva termina como siempre, y nada quedó dos veces en el servidor.
        nuevo.soltar(enviar);
        expect(await entro).toBeNull();
        await sync.sincronizar();
        expect(sync.foto()).toMatchObject({ modo: "servidor", guardando: false, conectado: true, pendientes: 0, trabados: 0 });
        const esperadas = cambio === "salir y entrar" && fin === "TiempoAgotado" ? ["AC456DE"] : ["AB123CD", "AC456DE"];
        expect(patentes(servidor.estado)).toEqual(esperadas);
        expect(patentes(sync.foto().estado)).toEqual(esperadas);
      });
    }
  }

  it("la espera por un error del servidor de la sesión anterior no frena a la nueva, y su reloj ya no toca nada", async () => {
    const servidor = new Servidor(1);
    servidor.claves = { "uno@lavadero.test:clave-uno-123": { usuario: "usr-1", rol: 1 } };
    const { sync, reloj } = armar(servidor);
    await sync.iniciar();
    const viejo = carga("AB123CD");
    servidor.fallaCon.add(viejo.id);
    sync.hacer(viejo);
    await sync.sincronizar();
    expect(reloj.esperas).toEqual([1000]);

    await sync.salir();
    expect(await sync.entrar("uno@lavadero.test", "clave-uno-123")).toBeNull();
    const nuevo = carga("AC456DE");
    sync.hacer(nuevo);
    await sync.sincronizar();
    expect(servidor.recibidos).toEqual([nuevo.id]);

    const foto = sync.foto();
    const antes = { lotes: servidor.lotes.length, traidas: servidor.pedidos.length };
    await reloj.correr(); // El de la sesión anterior.
    expect({ lotes: servidor.lotes.length, traidas: servidor.pedidos.length }).toEqual(antes);
    expect(sync.foto()).toEqual(foto);

    // Su propia espera arranca de nuevo en 1 s.
    const otro = carga("AD789FG");
    servidor.fallaCon.add(otro.id);
    sync.hacer(otro);
    await sync.sincronizar();
    expect(reloj.esperas).toEqual([1000, 1000]);
  });
});

describe("un envío que no contesta a tiempo (revisión R3-003)", () => {
  it("TiempoAgotado es la conexión: «Sin conexión», sin contar como error del servidor ni esperar para reenviar", async () => {
    const { sync, servidor, reloj } = armar();
    await sync.iniciar();
    const enviar = servidor.enviar.bind(servidor);
    let envios = 0;
    servidor.enviar = async () => {
      envios++;
      throw new TiempoAgotado();
    };
    sync.hacer(carga("AB123CD"));
    await sync.sincronizar();
    for (let i = 0; i < FALLAS_PARA_AVISAR; i++) {
      const antes = envios;
      await sync.sincronizar();
      expect(envios).toBeGreaterThan(antes);
    }
    expect(reloj.esperas).toEqual([]);
    expect(sync.foto()).toMatchObject({ conectado: false, guardando: false, pendientes: 1, trabados: 0 });
    expect(textoDeConexion(sync.foto())).toBe("Sin conexión · 1 pendiente");

    servidor.enviar = enviar;
    await sync.sincronizar();
    expect(sync.foto()).toMatchObject({ conectado: true, pendientes: 0, trabados: 0 });
  });
});

describe("cola larga (revisión T3)", () => {
  it(`sin internet se juntan más de ${MAX_LOTE}: al volver salen de a ${MAX_LOTE}, en orden, todos`, async () => {
    const { sync, servidor } = armar();
    await sync.iniciar();
    servidor.caido = true;
    const cs = Array.from({ length: MAX_LOTE + 30 }, (_, i) => comando({ tipo: "agregarCuenta", datos: { nombre: `Cuenta ${i}` } }));
    cs.forEach((c) => sync.hacer(c));
    await sync.sincronizar();
    servidor.caido = false;
    await sync.sincronizar();
    expect(servidor.lotes).toEqual([MAX_LOTE, 30]);
    expect(servidor.recibidos).toEqual(cs.map((c) => c.id));
    expect(sync.foto().pendientes).toBe(0);
  });
});

describe("si no se puede guardar en el equipo (revisión T3)", () => {
  class QueFalla extends EnMemoria {
    falla = true;
    async guardar(c: Cola) {
      if (this.falla) throw new DOMException("QuotaExceededError");
      return super.guardar(c);
    }
  }

  it("lo dice: «No se pudo guardar en este equipo»; y cuando vuelve a andar, deja de decirlo", async () => {
    const guardado = new QueFalla();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { sync, servidor } = armar(new Servidor(), guardado);
      await sync.iniciar();
      servidor.caido = true;
      sync.hacer(carga("AB123CD"));
      await sync.sincronizar();
      expect(sync.foto()).toMatchObject({ sinGuardarEnEquipo: true, pendientes: 1 });
      expect(textoDeConexion(sync.foto())).toBe("No se pudo guardar en este equipo");
      expect(error).toHaveBeenCalled();

      guardado.falla = false;
      sync.hacer(carga("AC456DE"));
      await new Promise((r) => setTimeout(r, 0));
      expect(sync.foto().sinGuardarEnEquipo).toBe(false);
      expect(textoDeConexion(sync.foto())).toBe("Sin conexión · 2 pendientes");
    } finally {
      error.mockRestore();
    }
  });
});

describe("dos pestañas en el mismo equipo (revisión T3)", () => {
  /** Lo que hace IndexedDB con `guardadoIndexedDB`: cada pestaña escribe fusionando con lo que ya hay. */
  class Compartido {
    cola: Cola | null = null;
    pestana(): Guardado {
      const conocidos = new Set<string>();
      const ver = (c: Cola) => c.pendientes.forEach((p) => conocidos.add(p.comando.id));
      return {
        leer: async () => {
          const c = this.cola === null ? null : (JSON.parse(JSON.stringify(this.cola)) as Cola);
          if (c) ver(c);
          return c;
        },
        guardar: async (c: Cola) => {
          ver(c);
          this.cola = JSON.parse(JSON.stringify(fusionar(this.cola, c, conocidos))) as Cola;
        },
        borrar: async () => {
          this.cola = null;
        },
      };
    }
  }

  it("las dos sin internet: lo pendiente de cada una queda guardado, y al recargar sale todo una sola vez", async () => {
    const servidor = new Servidor();
    const equipo = new Compartido();
    const a = armar(servidor, equipo.pestana());
    const b = armar(servidor, equipo.pestana());
    await a.sync.iniciar();
    await b.sync.iniciar();
    servidor.caido = true;
    const enA = carga("AB123CD");
    const enB = carga("AC456DE");
    a.sync.hacer(enA);
    b.sync.hacer(enB);
    const otroEnA = carga("AD789FG");
    a.sync.hacer(otroEnA);
    await Promise.all([a.sync.sincronizar(), b.sync.sincronizar()]);
    expect(equipo.cola?.pendientes.map((p) => p.comando.id).sort()).toEqual([enA.id, enB.id, otroEnA.id].sort());

    // Se cerraron las dos y se abre una sola con internet.
    servidor.caido = false;
    const c = armar(servidor, equipo.pestana());
    await c.sync.iniciar();
    expect(patentes(servidor.estado).sort()).toEqual(["AB123CD", "AC456DE", "AD789FG"]);
    expect(c.sync.foto().pendientes).toBe(0);
    expect(equipo.cola?.pendientes).toEqual([]);
  });

  it("lo que una pestaña ya confirmó y sacó no lo vuelve a meter la otra", async () => {
    const servidor = new Servidor();
    const equipo = new Compartido();
    const a = armar(servidor, equipo.pestana());
    await a.sync.iniciar();
    const b = armar(servidor, equipo.pestana());
    await b.sync.iniciar();
    servidor.caido = true;
    const enA = carga("AB123CD");
    a.sync.hacer(enA);
    await a.sync.sincronizar();
    servidor.caido = false;
    await a.sync.sincronizar();
    expect(equipo.cola?.pendientes).toEqual([]);
    // La otra pestaña escribe después: no conocía ese id, pero ya no está guardado.
    servidor.caido = true;
    b.sync.hacer(carga("AC456DE"));
    await b.sync.sincronizar();
    expect(equipo.cola?.pendientes.map((p) => p.comando.id)).not.toContain(enA.id);
  });

  it("fusionar: de otro usuario no se mezcla; lo conocido que ya no está se queda afuera", () => {
    const x = carga("AB123CD");
    const y = carga("AC456DE");
    const guardada: Cola = { base: null, usuario: "usr-1", pendientes: [{ comando: x }, { comando: y }] };
    expect(fusionar(guardada, { base: null, usuario: "usr-1", pendientes: [] }, new Set([x.id])).pendientes.map((p) => p.comando.id)).toEqual([y.id]);
    expect(fusionar(guardada, { base: null, usuario: "usr-2", pendientes: [] }, new Set())).toEqual({ base: null, usuario: "usr-2", pendientes: [] });
    expect(fusionar(null, guardada, new Set())).toBe(guardada);
  });
});
