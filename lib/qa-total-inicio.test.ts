// QA total (odd/tasks/qa-total.md, T1): Inicio, Detailing, la carga y el marco. S1 a S12.
import { readFileSync } from "node:fs";
import { createElement, type ComponentType, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Secciones } from "@/components/App";
import { BarraNovedad } from "@/components/BarraNovedad";
import { NavegacionMovil } from "@/components/BarrasMovil";
import { BotonCargar } from "@/components/CabeceraMostrador";
import { EstadoConexion } from "@/components/EstadoConexion";
import { FormularioAuto } from "@/components/FormularioAuto";
import { HojaCarga } from "@/components/HojaCarga";
import { Lateral } from "@/components/Lateral";
import { ListaSalidas } from "@/components/ListaSalidas";
import { BotonDelAuto, TarjetaDelAuto } from "@/components/TarjetaDelAuto";
import { useBorradorAuto, type BorradorAuto } from "@/components/usarBorradorAuto";
import type { Seccion } from "./acceso";
import { cargarAuto, type DatosAuto } from "./acciones";
import { admitir, intentar, type Comando } from "./comandos";
import { SERVICIO_DETAILING } from "./detailing";
import { DIA, MINUTO, inicioDelDia } from "./formato";
import { vacio } from "./pruebas/locales";
import { boton, buscarNodo, nodos, tocar, usar } from "./pruebas/tocar";
import { textoDeRechazos } from "./rechazos";
import { formaValida } from "./servidor/forma";
import { autorizar } from "./servidor/permisos";
import type { Foto } from "./sincronizacion/sincronizador";
import { textoDeLaHora } from "./tablero";
import { enlaceChat, enlaceWhatsApp } from "./telefono";
import { crearToques } from "./toques";
import type { Estado, Lavado } from "./tipos";

afterEach(() => vi.unstubAllGlobals());
const nada = () => {};
const html = <P extends object>(C: ComponentType<P>, props: P) => renderToStaticMarkup(createElement(C, props));
const texto = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
/** Cada prueba, un minuto después de la anterior: la pausa es de toda la pantalla. */
let reloj = 0;
const inicio = () => (reloj += 60_000);

const base = (): Estado => ({ ...vacio(), ahora: inicioDelDia(vacio().ahora) + 10 * 60 * MINUTO });
function con(e: Estado, cambio: Partial<DatosAuto> = {}) {
  const r = cargarAuto(e, { patente: "AB123CD", telefono: "3516120000", servicio: "tradicional", local: 1, nombre: "Rita Paz", salida: "18:00", ...cambio });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
}
/** Rita (con nota) y Nora, cada una con su auto. */
const dos = () => con(con(base(), { nota: "Sin siliconas" }), { patente: "AC456DE", telefono: "3516120001", nombre: "Nora" });

type Paso = (b: BorradorAuto, arbol: ReactNode) => void;
/** La carga entera: el borrador de verdad con su formulario. */
function carga(estado: Estado, ...pasos: Paso[]) {
  const hacer = vi.fn();
  const enfocado = vi.fn();
  vi.stubGlobal("document", { getElementById: (id: string) => ({ focus: () => enfocado(id) }), querySelector: (id: string) => ({ focus: () => enfocado(id) }) });
  let b!: BorradorAuto;
  let conocida: ReactNode = null;
  const Carga = () => {
    b = useBorradorAuto(estado);
    conocida = FormularioAuto({ estado, hacer, local: 1, borrador: b, alCargar: nada });
    return conocida;
  };
  usar(Carga, {}, ...pasos.map((p) => (x: ReactNode) => p(b, x)));
  return { b, hacer, enfocado, arbol: () => conocida, datos: hacer.mock.calls[0]?.[0].datos as DatosAuto | undefined };
}
const enviar: Paso = (_, x) => (buscarNodo(x, (n) => n.type === "form").props.onSubmit as (ev: unknown) => void)({ preventDefault: nada, timeStamp: inicio() });
const completar: Paso = (b) => {
  b.setServicio("tradicional");
  b.setSalida("18:30");
};
const mandado = (e: Estado, datos: DatosAuto) => {
  const r = intentar(e, { tipo: "cargarAuto", datos, id: "nuevo", hora: e.ahora, local: 1 });
  if (!r.ok) throw new Error(r.motivo);
  return r.estado;
};

describe("S1: la nota del cliente no se borra al cargarle otro auto", () => {
  const e = dos();
  it("al reconocerlo por teléfono se ve su nota y, sin tocarla, la carga no la manda", () => {
    const { b, datos } = carga(e, (x) => x.escribirPatente("AD789FG"), (x) => x.escribirTelefono("351 612 0000"), completar, enviar);
    expect(b.nota).toBe("");
    expect(datos).toBeDefined();
    expect(datos).not.toHaveProperty("nota");
    expect(mandado(e, datos!).clientes[0]).toMatchObject({ nota: "Sin siliconas", autos: ["AB123CD", "AD789FG"] });
    expect(carga(e, (x) => x.escribirTelefono("351 612 0000")).b.nota).toBe("Sin siliconas");
  });
  it("por patente tampoco la manda: si otro equipo la cambió mientras tanto, queda la nueva", () => {
    const vivo = { ...e, lavados: [] };
    const cambia = () => (vivo.clientes = vivo.clientes.map((c, i) => (i === 0 ? { ...c, nota: "La nueva" } : c)));
    const { datos } = carga(vivo, (x) => x.escribirPatente("AB123CD"), cambia, (x) => x.escribirTelefono("351 612 0000"), completar, enviar);
    expect(datos).toBeDefined();
    expect(datos).not.toHaveProperty("nota");
    expect(mandado(vivo, datos!).clientes[0].nota).toBe("La nueva");
  });
  it("vaciada a mano se borra; cambiada, queda la nueva", () => {
    const cargar = (nota: string) => carga(e, (x) => x.escribirPatente("AD789FG"), (x) => x.escribirTelefono("3516120000"), (x) => x.setNota(nota), completar, enviar).datos!;
    expect(mandado(e, cargar("")).clientes[0].nota).toBeNull();
    expect(mandado(e, cargar("Ojo el espejo")).clientes[0].nota).toBe("Ojo el espejo");
  });
  it("si el teléfono o la patente dejan de ser suyos, la nota se va; lo escrito a mano queda", () => {
    expect(carga(e, (x) => x.escribirTelefono("3516120000"), (x) => x.escribirTelefono("351612000")).b.nota).toBe("");
    expect(carga(e, (x) => x.escribirPatente("AB123CD"), (x) => x.escribirPatente("AB123C")).b.nota).toBe("");
    expect(carga(e, (x) => x.setNota("Apurado"), (x) => x.escribirTelefono("3516120009")).b.nota).toBe("Apurado");
    expect(carga(e, (x) => x.escribirTelefono("3516120000"), (x) => x.setNota("Otra"), (x) => x.escribirPatente("AB123CD")).b.nota).toBe("Otra");
    // De Rita a Nora: la de Rita, ni tocada, pasa a la ficha de Nora.
    expect(carga(e, (x) => x.escribirPatente("AB123CD"), (x) => x.setNota("De Rita"), (x) => x.escribirPatente("AC456DE")).b.nota).toBe("");
  });
  it("lo escrito a mano antes de reconocerlo no se pierde: se suma a la nota que ya tenía", () => {
    expect(carga(e, (x) => x.escribirTelefono("351 612 000"), (x) => x.setNota("rayón puerta izq"), (x) => x.escribirTelefono("351 612 0000")).b.nota).toBe("Sin siliconas, rayón puerta izq");
  });
  it("un cliente nuevo con nota la guarda", () => {
    const { datos } = carga(e, (x) => x.escribirPatente("AD789FG"), (x) => x.escribirTelefono("3516120009"), (x) => x.escribirNombre("Leo"), (x) => x.setNota("Apurado"), completar, enviar);
    expect(datos?.nota).toBe("Apurado");
  });
});

describe("S2: el WhatsApp de un cliente no se pisa con el de otro", () => {
  const e = { ...dos(), lavados: [] };
  const cargar = (telefono: string, estado: Estado = e) => carga(estado, (x) => x.escribirPatente("AB123CD"), (x) => x.escribirTelefono(telefono), completar, enviar);
  it("con la patente de una y el teléfono de otra, lo dice en el campo y no carga", () => {
    const { b, hacer, enfocado } = cargar("351 612 0001");
    expect(b.errores).toEqual({ telefono: "Ese WhatsApp ya es de Nora." });
    expect(hacer).not.toHaveBeenCalled();
    expect(enfocado.mock.calls).toEqual([["campo-telefono"]]);
    // Lo escrito sigue ahí.
    expect(b).toMatchObject({ patente: "AB123CD", telefono: "351 612 0001" });
  });
  it("junto con los demás errores", () => {
    const { b } = carga(e, (x) => x.escribirPatente("AB123CD"), (x) => x.escribirTelefono("3516120001"), enviar);
    expect(b.errores).toMatchObject({ telefono: "Ese WhatsApp ya es de Nora.", servicio: "Elegí un servicio." });
  });
  it("el suyo o uno nuevo cargan como siempre", () => {
    for (const t of ["3516120000", "3516129999"]) expect(cargar(t).hacer).toHaveBeenCalledTimes(1);
  });
  it("solo en el formulario: lo cargado sin internet se acepta igual", () => {
    const datos: DatosAuto = { patente: "AB123CD", telefono: "3516120001", servicio: "tradicional", local: 1, salida: "18:00" };
    expect(admitir(e, { tipo: "cargarAuto", datos })).toBeNull();
    expect(mandado(e, datos).clientes[0].telefono).toBe("3516120001");
  });
});

describe("S3: el segundo toque de un doble toque no cambia de pantalla", () => {
  it("`vale` solo mira: no pausa ni alarga la pausa", () => {
    const t = crearToques();
    expect(t.vale(0)).toBe(true);
    expect(t.accion(0)).toBe(true);
    expect([t.vale(699), t.vale(700)]).toEqual([false, true]);
    expect(t.abrir(1000)).toBe(true);
    expect([t.vale(1399), t.vale(1400)]).toEqual([false, true]);
  });
  const lateral = { estado: base(), local: 1 as const, seccion: "mostrador" as const, cambiarLocal: nada, rol: "dueno" as const, usuario: null, salir: nada, cambiarClave: nada };
  const ir = (irA: () => void, t: number) => {
    const iconoYTexto = (x: ReactNode) => buscarNodo(x, (n) => n.type === "button" && nodos(n).length > 0 && [n.props.children].flat().includes("Clientes"));
    for (const x of [NavegacionMovil({ vista: "mostrador", irA, pendientes: 0 }), Lateral({ ...lateral, irA })]) (iconoYTexto(x).props.onClick as (ev: unknown) => void)({ timeStamp: t });
  };
  it("después de «Cargar vehículo», la barra espera la pausa; un toque a propósito anda", () => {
    const irA = vi.fn();
    let t = 0;
    const { hacer } = carga({ ...dos(), lavados: [] }, (x) => x.escribirPatente("AB123CD"), completar, (b, x) => {
      enviar(b, x);
      t = reloj;
    });
    expect(hacer).toHaveBeenCalledTimes(1);
    ir(irA, t + 200);
    expect(irA).not.toHaveBeenCalled();
    ir(irA, t + 800);
    expect(irA.mock.calls).toEqual([["clientes"], ["clientes"]]);
  });
  it("con la carga mal, no hay pausa", () => {
    const irA = vi.fn();
    carga(base(), enviar);
    ir(irA, reloj + 1);
    expect(irA).toHaveBeenCalledTimes(2);
  });
  it("cerrar cualquier hoja también pausa", () => {
    vi.stubGlobal("document", { activeElement: null, querySelector: () => null });
    const irA = vi.fn();
    const t = inicio();
    usar(HojaCarga, { abierta: true, cerrar: nada, primerCampo: "x", children: null }, (x) =>
      (buscarNodo(x, (n) => n.type === "dialog").props.onClose as (ev: unknown) => void)({ timeStamp: t }));
    ir(irA, t + 150);
    expect(irA).not.toHaveBeenCalled();
    ir(irA, t + 450);
    expect(irA).toHaveBeenCalledTimes(2);
  });
  it("abrir la carga con doble toque no la manda, y el de cerrar no la vuelve a abrir", () => {
    const abrir = vi.fn();
    const t = inicio();
    const tocarAbrir = (cuando: number) => tocar(BotonCargar({ aMedias: "", abrir }), "Cargar vehículo", cuando);
    tocarAbrir(t);
    const { hacer } = carga({ ...dos(), lavados: [] }, (x) => x.escribirPatente("AB123CD"), completar, (_, x) =>
      (buscarNodo(x, (n) => n.type === "form").props.onSubmit as (ev: unknown) => void)({ preventDefault: nada, timeStamp: t + 150 }));
    expect(hacer).not.toHaveBeenCalled();
    tocarAbrir(t + 200);
    expect(abrir).toHaveBeenCalledTimes(1);
  });
  it("«Deshacer» del aviso tampoco toma el segundo toque", () => {
    const deshacer = vi.fn();
    const t = inicio();
    const barra = () => BarraNovedad({ novedad: { texto: "Cobrado.", deshacer: { tipo: "deshacerCobro", datos: { lavadoId: "x" } } }, deshacer });
    tocar(BotonCargar({ aMedias: "", abrir: nada }), "Cargar vehículo", t);
    tocar(barra(), "Deshacer", t + 100);
    expect(deshacer).not.toHaveBeenCalled();
    tocar(barra(), "Deshacer", t + 800);
    expect(deshacer).toHaveBeenCalledTimes(1);
  });
});

it("S4: lo escrito en Inicio y en Detailing sigue ahí al volver, cada uno por su lado", () => {
  let seccion: Seccion = "mostrador";
  const estado = base();
  const Prueba = () => Secciones({ seccion, estado, local: 1, rol: "dueno", hacer: nada, cambiarClave: nada, limpiarNovedad: nada });
  const borrador = (x: ReactNode) => buscarNodo(x, (n) => "borrador" in n.props).props.borrador as BorradorAuto;
  const visto: string[][] = [];
  const ver = (x: ReactNode) => visto.push([borrador(x).patente, borrador(x).servicio ?? ""]);
  usar(
    Prueba,
    {},
    (x) => {
      borrador(x).escribirPatente("AB 123");
      seccion = "detailing";
    },
    (x) => {
      ver(x);
      borrador(x).escribirPatente("AC 4");
      seccion = "clientes";
    },
    (x) => {
      expect(nodos(x).some((n) => "borrador" in n.props)).toBe(false);
      seccion = "mostrador";
    },
    (x) => {
      ver(x);
      borrador(x).vaciar();
      seccion = "detailing";
    },
    (x) => {
      ver(x);
      seccion = "mostrador";
    },
    ver,
  );
  expect(visto).toEqual([["", SERVICIO_DETAILING], ["AB 123", ""], ["AC 4", SERVICIO_DETAILING], ["", ""]]);
  // Al cambiar de local (o al salir) se desmonta: la `key` es el local.
  expect(readFileSync("components/App.tsx", "utf8")).toMatch(/<Secciones\s+key=\{local\}/);
});

describe("S5: un error corregido se va al corregirlo", () => {
  const e = { ...dos(), lavados: [] };
  it("WhatsApp y servicio, sin tocar los demás", () => {
    const { b } = carga(base(), enviar, (x) => x.escribirTelefono("3"));
    expect(b.errores.telefono).toBeUndefined();
    expect(b.errores).toMatchObject({ servicio: "Elegí un servicio.", patente: "Falta la patente." });
    const { b: otro } = carga(base(), enviar, (x) => x.setServicio("tradicional"));
    expect(otro.errores.servicio).toBeUndefined();
    expect(otro.errores.telefono).toBeDefined();
  });
  it("al reconocer al cliente, su nombre y su WhatsApp ya no faltan", () => {
    expect(carga(e, enviar, (x) => x.escribirPatente("AB123CD")).b.errores).toMatchObject({ telefono: undefined, nombre: undefined });
    expect(carga(e, enviar, (x) => x.escribirTelefono("3516120000")).b.errores.nombre).toBeUndefined();
  });
  it("«Ese WhatsApp ya es de…» se va al corregir la patente; uno mal escrito, no", () => {
    const deNora = carga(e, (x) => x.escribirPatente("AB123CD"), (x) => x.escribirTelefono("3516120001"), enviar, (x) => x.escribirPatente("AC456DE"));
    expect(deNora.b.errores.telefono).toBeUndefined();
    expect(carga(e, (x) => x.escribirTelefono("12"), enviar, (x) => x.escribirPatente("AD7")).b.errores.telefono).toMatch(/^Poné el celular/);
  });
});

describe("S6: con teclado, «A secado» no pierde el foco", () => {
  function pasar(vecina: "libre" | "lleno" | "ninguna", enfocado = true) {
    const doc = { activeElement: null as unknown, body: {}, querySelector: () => main };
    const foco = vi.fn();
    const elemento = (nombre: string, disabled = false) => {
      const x = { nombre, isConnected: true, focus: (o: unknown) => {
        if (disabled) return;
        foco(nombre, o);
        doc.activeElement = x;
      } };
      return x;
    };
    const main = elemento("main");
    const li = { isConnected: true, querySelectorAll: () => [elemento("ver"), elemento("a secado", vecina === "lleno")] };
    const propio = { closest: () => ({ nextElementSibling: vecina === "ninguna" ? null : li, previousElementSibling: null }) };
    doc.activeElement = enfocado ? propio : doc.body;
    let cuadro = nada;
    vi.stubGlobal("document", doc);
    vi.stubGlobal("requestAnimationFrame", (f: () => void) => {
      cuadro = f;
      return 1;
    });
    const estado = con(base());
    const hacer = vi.fn(() => {
      if (enfocado) doc.activeElement = doc.body;
    });
    usar(BotonDelAuto, { lavado: estado.lavados[0], estado, hacer, abrir: nada }, (x) =>
      expect((boton(x, "A secado").props.onClick as (ev: unknown) => unknown)({ timeStamp: inicio(), currentTarget: propio })).toBeUndefined());
    cuadro();
    expect(hacer).toHaveBeenCalledTimes(1);
    return foco.mock.calls;
  }
  it("sigue en la acción del auto que queda; sin acción, en el auto; sin autos, en el contenido; nunca mueve la pantalla", () => {
    expect(pasar("libre")).toEqual([["a secado", { preventScroll: true }]]);
    expect(pasar("lleno")).toEqual([["ver", { preventScroll: true }]]);
    expect(pasar("ninguna")).toEqual([["main", { preventScroll: true }]]);
  });
  it("si el foco no estaba en el botón, no lo toca", () => {
    expect(pasar("libre", false)).toEqual([]);
  });
  it("con Enter apretado no pasa el auto siguiente", () => {
    const estado = con(base());
    const tecla = (repeat: boolean) => {
      const preventDefault = vi.fn();
      usar(BotonDelAuto, { lavado: estado.lavados[0], estado, hacer: nada, abrir: nada }, (x) => (boton(x, "A secado").props.onKeyDown as (ev: unknown) => void)({ repeat, preventDefault }));
      return preventDefault.mock.calls.length;
    };
    expect([tecla(true), tecla(false)]).toEqual([1, 0]);
  });
});

describe("S7: un auto de otro día muestra la fecha de su hora de salida", () => {
  const hoy = con(base());
  const l = hoy.lavados[0];
  const maniana = { ...hoy, ahora: hoy.ahora + DIA };
  const pantallas = (e: Estado) => [
    html(TarjetaDelAuto, { lavado: l, estado: e, hacer: nada, abrir: nada }),
    html(ListaSalidas, { estado: e, local: 1, hacer: nada, abrir: nada }),
  ];
  it("en la tarjeta, la lista y la hoja, con el color de siempre", () => {
    for (const h of pantallas(maniana)) {
      expect(h).toMatch(/<span aria-hidden="true"[^>]*>del 8\/12<\/span>/);
      expect(h).toContain("sale 18:00 del 8/12, no llega");
      expect(h).toContain("text-error");
      expect(h).toContain('title="Sale 18:00 del 8/12, no llega.');
    }
    expect(textoDeLaHora(maniana, l)).toMatch(/^No llega a las 18:00 del 8\/12\. /);
  });
  it("el de hoy, solo la hora", () => {
    for (const h of pantallas(hoy)) expect(h).not.toContain("del 8/12");
    expect(textoDeLaHora(hoy, l)).toMatch(/^Sale 18:00\. /);
  });
});

it("S8: un 3541-555 es un teléfono como cualquiera", () => {
  expect(enlaceWhatsApp("3541555001", "Hola")).toBe("https://api.whatsapp.com/send?phone=5493541555001&text=Hola");
  expect(enlaceChat("3541555001")).toBe("https://api.whatsapp.com/send?phone=5493541555001");
});

describe("S9: «Guardando…» no corre la pantalla", () => {
  const foto = (cambio: Partial<Foto> = {}): Foto => ({ modo: "servidor", estado: null, rol: 1, conectado: true, guardando: false, pendientes: 0, trabados: 0, sinGuardarEnEquipo: false, sinBorrarEnEquipo: false, problema: null, ...cambio });
  const p = (f: Foto) => /<p class="([^"]*)">([^<]*)<\/p>/.exec(html(EstadoConexion, { foto: f }));
  it("va encima, sin tapar los toques; lo que dura ocupa su renglón; todo se anuncia", () => {
    const guardando = p(foto({ guardando: true, pendientes: 1 }))!;
    expect(guardando[2]).toBe("Guardando…");
    expect(guardando[1].split(" ")).toEqual(expect.arrayContaining(["absolute", "pointer-events-none"]));
    const sin = p(foto({ conectado: false }))!;
    expect(sin[2]).toBe("Sin conexión");
    expect(sin[1]).not.toContain("absolute");
    // El anuncio está siempre: si naciera con el texto, el lector de pantalla no lo diría.
    for (const f of [foto(), foto({ guardando: true }), foto({ conectado: false })]) expect(html(EstadoConexion, { foto: f })).toMatch(/^<div role="status"/);
    expect(texto(html(EstadoConexion, { foto: foto() }))).toBe("");
  });
});

it("S10: en la tarjeta angosta el botón baja de renglón en vez de partir palabras", () => {
  const e = con(base(), { modelo: "Taos" });
  const h = html(TarjetaDelAuto, { lavado: e.lavados[0], estado: e, hacer: nada, abrir: nada });
  const [, renglon, dato] = /<div class="([^"]*)"><p class="([^"]*)"><span class="block">Taos/.exec(h)!;
  expect(renglon.split(" ")).toContain("flex-wrap");
  expect(dato.split(" ")).toEqual(expect.arrayContaining(["wrap-break-word", "max-w-full"]));
  expect(dato).not.toMatch(/wrap-anywhere|min-w-0/);
});

it("S11: los botones del detalle no se salen de la hoja en el celular", () => {
  expect(readFileSync("components/DetalleDelAuto.tsx", "utf8")).toMatch(/QUIETO = "[^"]*max-lg:-mx-4 max-lg:px-4 /);
});

describe("S12: el aviso de un rechazo dice de qué es", () => {
  const e = { ...dos(), cuentas: ["Galicia"] };
  let n = 0;
  const rechazo = (tipo: string, datos: object, motivo = "Lavando lleno", id = `r${++n}`) => ({ comando: { id, tipo, datos, hora: e.ahora, local: 1 } as unknown as Comando, motivo });
  const [rita, nora] = e.lavados as [Lavado, Lavado];
  it("uno: la patente, el gasto, el cliente o la cosa", () => {
    const uno = (tipo: string, datos: object) => textoDeRechazos([rechazo(tipo, datos)], e);
    expect(uno("volverEtapa", { lavadoId: rita.id })).toBe("No se guardó AB123CD: Lavando lleno");
    expect(uno("cargarAuto", { patente: "ad 789 fg" })).toBe("No se guardó AD789FG: Lavando lleno");
    expect(uno("cargarGasto", { concepto: "Shampoo" })).toBe("No se guardó 1 cambio. Gasto Shampoo. Lavando lleno");
    expect(uno("corregirTelefono", { clienteId: nora.clienteId, telefono: "1" })).toBe("No se guardó la ficha de Nora: Lavando lleno");
    expect(uno("editarServicio", { local: 1, servicio: "tradicional", datos: {} })).toBe("No se guardó el servicio Tradicional: Lavando lleno");
    expect(uno("quitarCuenta", { nombre: "Galicia" })).toBe("No se guardó la cuenta Galicia: Lavando lleno");
    expect(uno("editarHorario", { local: 1 })).toBe("No se guardó el horario: Lavando lleno");
  });
  it("un anulado sigue teniendo patente; sin rastro, lo dice sin inventar", () => {
    expect(textoDeRechazos([rechazo("pasarASecado", { lavadoId: rita.id })], { ...e, lavados: [], anulados: [rita] })).toBe("No se guardó AB123CD: Lavando lleno");
    expect(textoDeRechazos([rechazo("pasarASecado", { lavadoId: "x" })], e)).toBe("No se guardó un auto: Lavando lleno");
    expect(textoDeRechazos([rechazo("pasarASecado", { lavadoId: "x" })], null)).toBe("No se guardó un auto: Lavando lleno");
    expect(textoDeRechazos([rechazo("deLaVersionAnterior", {})], e)).toBe("No se guardó un cambio: Lavando lleno");
  });
  it("varios: los nombra, sin repetir; el motivo, si es el mismo", () => {
    const a = rechazo("pasarASecado", { lavadoId: rita.id });
    const b = rechazo("pasarASecado", { lavadoId: nora.id });
    expect(textoDeRechazos([a, b], e)).toBe("No se guardaron 2 cambios (AB123CD y AC456DE): Lavando lleno");
    expect(textoDeRechazos([a, { ...b, motivo: "Otro." }, rechazo("editarCupos", {})], e)).toBe("No se guardaron 3 cambios: AB123CD, AC456DE y los cupos.");
    const muchos = [a, b, rechazo("editarCupos", {}), rechazo("editarHorario", {}), rechazo("arquear", {})];
    expect(textoDeRechazos(muchos, e)).toBe("No se guardaron 5 cambios (AB123CD, AC456DE, los cupos y 2 más): Lavando lleno");
  });
  it("la carga rechazada arrastra lo que se le hizo: un auto solo, con el motivo de la carga", () => {
    const rs = [rechazo("cargarAuto", { patente: "AD789FG" }, "Ese auto ya está adentro.", "c1"), rechazo("pasarASecado", { lavadoId: "c1" }, "Ya no corresponde.")];
    expect(textoDeRechazos(rs, e)).toBe("No se guardaron 2 cambios (AD789FG): Ese auto ya está adentro.");
  });
});

describe("S24: pasar un auto a otro cliente", () => {
  const e = { ...dos(), lavados: [] };
  const NORA = e.clientes[1];
  const pasar = (estado: Estado, clienteId: string, patente = "AB 123 CD") => intentar(estado, { tipo: "pasarAuto", datos: { patente, clienteId }, id: "p", hora: estado.ahora, local: 1 });
  it("la patente queda solo en el nuevo; lo demás de los dos no cambia", () => {
    const r = pasar(e, NORA.id);
    expect(r.ok && r.estado.clientes).toEqual([{ ...e.clientes[0], autos: [] }, { ...NORA, autos: ["AC456DE", "AB123CD"] }]);
  });
  it("si ya es suyo, no está o la patente no vale, no corresponde", () => {
    for (const r of [pasar(e, NORA.id, "AC456DE"), pasar(e, "nadie"), pasar(e, NORA.id, "x")]) expect(r.ok).toBe(false);
  });
  it("lo puede hacer el encargado, y el servidor lo acepta con esa forma sola", () => {
    const c = { tipo: "pasarAuto", datos: { patente: "AB123CD", clienteId: NORA.id }, id: "p", hora: e.ahora, local: 1 } as Comando;
    expect(autorizar(1, e, c)).toBeNull();
    expect(formaValida(c.tipo, c.datos)).toBe(true);
    expect(formaValida(c.tipo, { patente: "AB123CD" })).toBe(false);
  });
  it("con el WhatsApp de otra se ofrece enseguida; al tocarlo se pasa, vienen su nombre y su nota, y la carga entra a su nombre", () => {
    let vivo: Estado = { ...e, clientes: [e.clientes[0], { ...NORA, nota: "Cuidado el espejo" }] };
    const estado = new Proxy({} as Estado, { get: (_, k) => vivo[k as keyof Estado], ownKeys: () => Reflect.ownKeys(vivo), getOwnPropertyDescriptor: (_, k) => ({ value: vivo[k as keyof Estado], enumerable: true, configurable: true }) });
    const escrito = carga(estado, (x) => x.escribirPatente("AB123CD"), (x) => x.escribirTelefono("351 612 0001"));
    const campo = () => buscarNodo(escrito.arbol(), (n) => "pasar" in n.props);
    expect(campo().props.error).toBe("Ese WhatsApp ya es de Nora.");
    const todo = carga(estado, (x) => x.escribirPatente("AB123CD"), (x) => x.escribirTelefono("351 612 0001"), (_, x) => {
      const { pasar: ofrecer } = buscarNodo(x, (n) => "pasar" in n.props).props as { pasar: { a: string; hacer: (ev: { timeStamp: number }) => void } };
      expect(ofrecer.a).toBe("Nora");
      ofrecer.hacer({ timeStamp: inicio() });
      const r = pasar(vivo, NORA.id);
      if (r.ok) vivo = r.estado;
    }, completar, enviar);
    expect(todo.hacer.mock.calls.map((c) => c[0].tipo)).toEqual(["pasarAuto", "cargarAuto"]);
    const datos = todo.hacer.mock.calls[1][0].datos as DatosAuto;
    expect(datos.nombre).toBe("Nora");
    expect(datos).not.toHaveProperty("nota");
    expect(mandado(vivo, datos).lavados[0].clienteId).toBe(NORA.id);
  });
});
