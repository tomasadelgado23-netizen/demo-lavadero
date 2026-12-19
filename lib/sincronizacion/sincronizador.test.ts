import { describe, expect, it } from "vitest";

import { intentar, type Comando } from "@/lib/comandos";
import { MINUTO } from "@/lib/formato";
import { DATOS, nuevo } from "@/lib/pruebas/acciones";
import type { Estado, LocalId, Rol } from "@/lib/tipos";
import type { Base, Cola, Resultado } from "./cola";
import { LoteRechazado, SinSesion, crearSincronizador, type Guardado, type Red } from "./sincronizador";
import { avisoAlSalir, textoDeConexion } from "./conexion";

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

  constructor(public rol: Rol = 2) {}

  private revisar() {
    if (this.caido) throw new TypeError("Failed to fetch");
    if (!this.sesion) throw new SinSesion();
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

  async enviar(comandos: Comando[]) {
    this.revisar();
    if (this.rechazarLote) throw new LoteRechazado("El servidor no aceptó estos cambios.");
    this.recibidos.push(...comandos.map((c) => c.id));
    const resultados = comandos.map((c) => this.aplicar(c));
    if (this.cortarRespuesta) throw new TypeError("Failed to fetch");
    return resultados;
  }

  async quien() {
    if (this.caido) throw new TypeError("Failed to fetch");
    return this.sesion ? this.usuario : null;
  }

  async entrar(email: string, clave: string) {
    if (this.caido) throw new TypeError("Failed to fetch");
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

  async traer(desde: number | null): Promise<Base | null> {
    this.revisar();
    const seq = this.ultimoAceptado();
    if (desde !== null && seq <= desde) return null;
    return { seq, rol: this.rol, estado: this.estado };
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

function armar(servidor = new Servidor(), guardado = new EnMemoria()) {
  const rechazos: string[] = [];
  const sync = crearSincronizador({ red: servidor, guardado, alRechazar: (rs) => rechazos.push(...rs.map((r) => r.motivo)) });
  return { servidor, guardado, sync, rechazos };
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

  it("sin internet y sin nada guardado, también pide entrar", async () => {
    const servidor = new Servidor();
    servidor.caido = true;
    const { sync } = armar(servidor);
    await sync.iniciar();
    expect(sync.foto()).toMatchObject({ modo: "entrar", estado: null });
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

  it("si no se pudo cerrar la sesión (sin internet), no borra nada", async () => {
    const { sync, servidor, guardado } = await conUnPendiente();
    servidor.caido = true;
    await expect(sync.salir()).rejects.toThrow();
    expect(guardado.cola?.pendientes).toHaveLength(1);
    expect(sync.foto()).toMatchObject({ modo: "servidor", pendientes: 1 });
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
});
