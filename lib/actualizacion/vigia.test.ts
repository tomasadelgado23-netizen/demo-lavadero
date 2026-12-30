import { beforeEach, describe, expect, it, vi } from "vitest";
import { ESPERA_BOTON_MS, QUIETA_MS } from "./decidir";
import { crearOcupaciones, type Motivo } from "./ocupado";
import { conectarPantalla } from "./pantalla";
import { crearIntentos, crearVigia } from "./vigia";

const memoria = (inicial: Record<string, string> = {}) => {
  const m = new Map(Object.entries(inicial));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const ENTORNO = { servidor: "bbb" as string | null, adentro: true, enLinea: true, sinMandar: false, trabados: false };

let t = 0;
let recargar = vi.fn<() => void>();
beforeEach(() => {
  t = 1000;
  recargar = vi.fn<() => void>();
});
const armar = (almacen: () => Pick<Storage, "getItem" | "setItem">, propia: string | undefined = "aaa") => {
  const ocupaciones = crearOcupaciones();
  return { ocupaciones, vigia: crearVigia({ propia, ahora: () => t, intentos: crearIntentos(almacen), ocupaciones, recargar }) };
};

describe("S2: la espera de un minuto sin tocarla", () => {
  it("cuenta desde que se abrió y desde cada toque", () => {
    const m = memoria();
    const { vigia } = armar(() => m);
    vigia.mirar(ENTORNO);
    t += QUIETA_MS - 1;
    vigia.mirar(ENTORNO);
    expect(recargar).not.toHaveBeenCalled();
    vigia.tocar();
    t += QUIETA_MS - 1;
    vigia.mirar(ENTORNO);
    expect(recargar).not.toHaveBeenCalled();
    t += 1;
    vigia.mirar(ENTORNO);
    expect(recargar).toHaveBeenCalledTimes(1);
  });

  it("no recarga con algo abierto y sí cuando se suelta", () => {
    const m = memoria();
    const { vigia, ocupaciones } = armar(() => m);
    const soltar = ocupaciones.registrar("hoja");
    t += QUIETA_MS;
    vigia.mirar(ENTORNO);
    expect(recargar).not.toHaveBeenCalled();
    soltar();
    vigia.mirar(ENTORNO);
    expect(recargar).toHaveBeenCalledTimes(1);
  });
});

describe("S5: una sola recarga sola por versión", () => {
  it("si vuelve con la versión vieja (o el servidor alterna dos), no entra en bucle", () => {
    const m = memoria();
    for (const servidor of ["bbb", "bbb", "ccc", "bbb", "ccc"]) {
      const { vigia } = armar(() => m);
      t += QUIETA_MS;
      for (let i = 0; i < 5; i++) vigia.mirar({ ...ENTORNO, servidor });
    }
    expect(recargar).toHaveBeenCalledTimes(2);
  });

  it("después queda el botón, a los 10 minutos", () => {
    const m = memoria();
    armar(() => m).vigia.mirar(ENTORNO);
    const primero = armar(() => m).vigia;
    t += QUIETA_MS;
    primero.mirar(ENTORNO);
    const { vigia } = armar(() => m);
    vigia.mirar(ENTORNO);
    expect(vigia.foto().boton).toBe(false);
    t += ESPERA_BOTON_MS;
    vigia.mirar(ENTORNO);
    expect(vigia.foto().boton).toBe(true);
    expect(recargar).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["no deja leer", () => { throw new Error("SecurityError"); }],
    ["no deja escribir", () => ({ getItem: () => null, setItem: () => { throw new Error("QuotaExceededError"); } })],
    ["no guarda nada", () => ({ getItem: () => null, setItem: () => {} })],
  ])("si sessionStorage %s, no se recarga sola; el botón sí", (_, almacen) => {
    const { vigia } = armar(almacen);
    vigia.mirar(ENTORNO);
    t += ESPERA_BOTON_MS;
    vigia.mirar(ENTORNO);
    expect(recargar).not.toHaveBeenCalled();
    expect(vigia.foto().boton).toBe(true);
    vigia.pedir(ENTORNO);
    expect(recargar).toHaveBeenCalledTimes(1);
  });
});

describe("S4: el botón", () => {
  const conBoton = (motivo: Motivo) => {
    const m = memoria();
    const x = armar(() => m);
    const soltar = x.ocupaciones.registrar(motivo);
    x.vigia.mirar(ENTORNO);
    t += ESPERA_BOTON_MS;
    x.vigia.mirar(ENTORNO);
    expect(x.vigia.foto()).toEqual({ boton: true, aviso: null });
    return { ...x, soltar };
  };

  it("con algo a medias no recarga: sigue ahí y lo dice hasta que se resuelve", () => {
    const { vigia, soltar } = conBoton("auto");
    vigia.pedir(ENTORNO);
    expect(recargar).not.toHaveBeenCalled();
    expect(vigia.foto()).toEqual({ boton: true, aviso: "Primero terminá el auto que quedó a medio cargar." });
    soltar();
    vigia.tocar();
    vigia.mirar(ENTORNO);
    expect(vigia.foto()).toEqual({ boton: true, aviso: null });
    vigia.pedir(ENTORNO);
    expect(recargar).toHaveBeenCalledTimes(1);
  });

  it("si solo hay un menú abierto o un aviso abajo, recarga", () => {
    const { vigia } = conBoton("novedad");
    vigia.pedir(ENTORNO);
    expect(recargar).toHaveBeenCalledTimes(1);
  });

  it("se va si el servidor vuelve a la versión de la app, y avisa solo cuando cambia", () => {
    const { vigia } = conBoton("campos");
    const oyente = vi.fn();
    const dejar = vigia.suscribir(oyente);
    vigia.mirar(ENTORNO);
    expect(oyente).not.toHaveBeenCalled();
    vigia.mirar({ ...ENTORNO, servidor: "aaa" });
    expect(vigia.foto()).toEqual({ boton: false, aviso: null });
    expect(oyente).toHaveBeenCalledTimes(1);
    dejar();
  });
});

it("S1: sin la versión de la app o la del servidor, no hace nada", () => {
  const m = memoria();
  for (const [propia, servidor] of [["", "bbb"], ["aaa", null]] as const) {
    const { vigia } = armar(() => m, propia);
    vigia.mirar({ ...ENTORNO, servidor });
    t += ESPERA_BOTON_MS * 2;
    vigia.mirar({ ...ENTORNO, servidor });
    expect(vigia.foto().boton).toBe(false);
  }
  expect(recargar).not.toHaveBeenCalled();
});

describe("lo que ocupa la pantalla", () => {
  it("lo que se perdería manda sobre lo que solo está abierto, y soltar dos veces no suelta otro", () => {
    const o = crearOcupaciones();
    expect(o.estado()).toEqual({ ocupada: "libre", autoAMedias: false });
    const menu = o.registrar("menu");
    expect(o.estado().ocupada).toBe("abierta");
    const campos = o.registrar("campos");
    const otros = o.registrar("campos");
    expect(o.estado().ocupada).toBe("aMedias");
    campos();
    campos();
    expect(o.estado().ocupada).toBe("aMedias");
    otros();
    menu();
    expect(o.estado().ocupada).toBe("libre");
  });

  it.each<Motivo>(["auto", "hoja", "cobro", "campos", "cuenta", "usuario", "claveTemporal", "clave", "mensajeLibre"])("«%s» se perdería", (m) => {
    const o = crearOcupaciones();
    o.registrar(m);
    expect(o.estado()).toEqual({ ocupada: "aMedias", autoAMedias: m === "auto" });
  });
  it.each<Motivo>(["menu", "formulario", "promo"])("«%s» está abierto y se puede olvidar", (m) => {
    const o = crearOcupaciones();
    o.registrar(m);
    expect(o.estado().ocupada).toBe("abierta");
    o.registrar("novedad");
    expect(o.estado().ocupada).toBe("mirando");
  });
  it.each<Motivo>(["novedad", "saliendo", "impresion"])("«%s» solo hace esperar", (m) => {
    const o = crearOcupaciones();
    o.registrar(m);
    expect(o.estado().ocupada).toBe("mirando");
  });
});

describe("S2: los toques y la impresión, en la ventana", () => {
  it.each(["pointerdown", "pointermove", "touchstart", "keydown", "wheel", "input"])("«%s» es alguien usándola; al desconectar, no", (tipo) => {
    const ventana = new EventTarget();
    const tocar = vi.fn();
    const cortar = conectarPantalla(ventana, { tocar, ocupaciones: crearOcupaciones() });
    ventana.dispatchEvent(new Event(tipo));
    expect(tocar).toHaveBeenCalledTimes(1);
    cortar();
    ventana.dispatchEvent(new Event(tipo));
    expect(tocar).toHaveBeenCalledTimes(1);
  });

  it("imprimiendo está ocupada, y al terminar vuelve a contar el minuto", () => {
    const ventana = new EventTarget();
    const tocar = vi.fn();
    const ocupaciones = crearOcupaciones();
    const cortar = conectarPantalla(ventana, { tocar, ocupaciones });
    ventana.dispatchEvent(new Event("beforeprint"));
    ventana.dispatchEvent(new Event("beforeprint"));
    expect(ocupaciones.estado().ocupada).toBe("mirando");
    ventana.dispatchEvent(new Event("afterprint"));
    expect(ocupaciones.estado().ocupada).toBe("libre");
    expect(tocar).toHaveBeenCalledTimes(1);
    ventana.dispatchEvent(new Event("beforeprint"));
    cortar();
    expect(ocupaciones.estado().ocupada).toBe("libre");
  });
});
