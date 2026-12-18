import { describe, expect, it } from "vitest";

import { intentar, type Comando } from "@/lib/comandos";
import { MINUTO } from "@/lib/formato";
import { DATOS, nuevo } from "@/lib/pruebas/acciones";
import type { Estado, LocalId, Rol } from "@/lib/tipos";
import type { Base, Cola, Resultado } from "./cola";
import { LoteRechazado, SinSesion, crearSincronizador, type Guardado, type Red } from "./sincronizador";
import { textoDeConexion } from "./conexion";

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

  it("sin sesión queda en modo demo (la app de hoy)", async () => {
    const servidor = new Servidor();
    servidor.sesion = false;
    const { sync } = armar(servidor);
    await sync.iniciar();
    expect(sync.foto().modo).toBe("demo");
  });

  it("sin internet y sin nada guardado, también arranca en demo", async () => {
    const servidor = new Servidor();
    servidor.caido = true;
    const { sync } = armar(servidor);
    await sync.iniciar();
    expect(sync.foto().modo).toBe("demo");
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
