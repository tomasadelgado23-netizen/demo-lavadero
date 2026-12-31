// Precio editable (odd/tasks/cola-y-carga.md, S4 y S2): «lo que vos vas a poder editar es el precio completo».
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { CampoTotal } from "@/components/CampoTotal";
import { CobrarAuto } from "@/components/CobrarAuto";
import { TotalTrabajo } from "@/components/ElegirTrabajo";
import { FormularioAuto } from "@/components/FormularioAuto";
import { HojaDelAuto } from "@/components/HojaDelAuto";
import { MediosDePago } from "@/components/MediosDePago";
import { MovimientosDeHoy } from "@/components/MovimientosDeHoy";
import { useBorradorAuto, type BorradorAuto } from "@/components/usarBorradorAuto";
import { crearBaseDePrueba, crearUsuarioDePrueba, type BaseDePrueba } from "@/test/base-de-prueba";
import { cargarAuto, cobrar, crearPromo, deshacerCobro, type DatosAuto } from "./acciones";
import { cambiarServicio } from "./acciones/cambiar-servicio";
import { admitir, pedir } from "./comandos";
import { cierreDelDia, porCobrarDe, resumenDelDia } from "./consultas";
import { finanzas } from "./finanzas";
import { MINUTO, inicioDelDia, pesos } from "./formato";
import { TOPE_PESOS } from "./pesos";
import { secarYListo } from "./pruebas/listo";
import { vacio } from "./pruebas/locales";
import { buscarNodo, nodos, tocar, usar } from "./pruebas/tocar";
import { accesoA, type Contexto } from "./servidor/acceso";
import { cargarEstado, procesarComandos } from "./servidor/comandos";
import { formaValida } from "./servidor/forma";
import type { Estado, Lavado } from "./tipos";

type Arbol = Parameters<typeof buscarNodo>[0];
afterEach(() => vi.unstubAllGlobals());
const nada = () => {};
const html = <P extends object>(C: ComponentType<P>, props: P) => renderToStaticMarkup(createElement(C, props));
const texto = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
let reloj = 9e8;
const inicio = () => (reloj += 60_000);

let k = 0;
const datos = (cambio: Partial<DatosAuto> = {}): DatosAuto => {
  const i = k++;
  return { patente: `AG${100 + i}PE`, telefono: `3514449${100 + i}`, servicio: "tradicional", local: 1, nombre: `Cliente ${i}`, salida: "18:00", ...cambio };
};
function cargado(e: Estado, cambio: Partial<DatosAuto> = {}) {
  const r = cargarAuto(e, datos(cambio));
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, l: r.estado.lavados.at(-1) as Lavado };
}
const base = (): Estado => ({ ...vacio(), ahora: inicioDelDia(vacio().ahora) + 10 * 60 * MINUTO });
const conPromo = () => {
  const r = crearPromo(base(), 1, { tipo: "unDia", dia: inicioDelDia(base().ahora), descuento: 20 }, "p");
  if (!r.ok) throw new Error("sin promo");
  return r.estado;
};
const de = (e: Estado, id: string) => e.lavados.find((l) => l.id === id)!;
const cambiado = (e: Estado, l: Lavado, servicio: string, extras: string[] = []) => {
  const r = cambiarServicio(e, l.id, servicio, extras);
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return de(r.estado, l.id);
};

describe("al cargar", () => {
  it("con `importe`, vale ese y queda marcado; sin él, el de lista con la promo, sin marca", () => {
    expect(cargado(base(), { importe: 25000 }).l).toMatchObject({ importe: 25000, precioCalculado: 30000 });
    expect(cargado(conPromo(), { importe: 25000 }).l).toMatchObject({ importe: 25000, precioCalculado: 24000 });
    const { l } = cargado(conPromo());
    expect(l.importe).toBe(24000);
    expect(l).not.toHaveProperty("precioCalculado");
  });
  it("corregir el servicio de un precio a mano vuelve a la lista: no lo toma como un descuento", () => {
    // 24.000 es justo un 20 % menos que la lista.
    const { e, l } = cargado(base(), { importe: 24000 });
    const r = cambiado(e, l, "premium");
    expect(r.importe).toBe(58000);
    expect(r).not.toHaveProperty("precioCalculado");
    // El descuento de verdad se sigue conservando.
    const promo = cargado(conPromo());
    expect(cambiado(promo.e, promo.l, "premium").importe).toBe(46400);
    // También si además se escribió el precio a mano: la promo era suya.
    const aMano = cargado(conPromo(), { importe: 22000 });
    expect(cambiado(aMano.e, aMano.l, "premium").importe).toBe(46400);
  });
  it("sin cambiar nada, el precio a mano queda", () => {
    const { e, l } = cargado(base(), { importe: 25000 });
    expect(cambiado(e, l, "tradicional")).toEqual(l);
  });
});

describe("al cobrar", () => {
  const listo = (cambio: Partial<DatosAuto> = {}) => {
    const { e, l } = cargado(base(), cambio);
    return { e: secarYListo(e, l.id, false), l };
  };
  it("lo cobrado es lo que suman Caja, Finanzas y el resumen; «Deshacer» vuelve al de antes", () => {
    const { e, l } = listo();
    const r = cobrar(e, l.id, "efectivo", undefined, 27500);
    expect(de(r, l.id).importe).toBe(27500);
    expect(cierreDelDia(r).porMedio.efectivo).toBe(27500);
    expect(finanzas(r, 1, "hoy").ingresos).toBe(27500);
    expect(resumenDelDia(r).total).toBe(27500);
    const vuelto = deshacerCobro(r, l.id);
    expect(vuelto.lavados).toEqual(e.lavados);
    expect(porCobrarDe(vuelto, 1).total).toBe(30000);
  });
  it("con un precio a mano de la carga, «Deshacer» vuelve a ese y sigue marcado", () => {
    const { e, l } = listo({ importe: 25000 });
    expect(deshacerCobro(cobrar(e, l.id, "debito", undefined, 20000), l.id).lavados).toEqual(e.lavados);
  });
  it("sin `importe`, o con el mismo, se guarda como siempre", () => {
    const { e, l } = listo();
    const cobro = { medio: "efectivo", hora: e.ahora };
    expect(de(cobrar(e, l.id, "efectivo"), l.id)).toEqual({ ...de(e, l.id), cobro });
    expect(de(cobrar(e, l.id, "efectivo", undefined, 30000), l.id)).toEqual({ ...de(e, l.id), cobro });
  });
  it("un cobro que no corresponde no cambia el importe", () => {
    const { e, l } = cargado(base());
    expect(cobrar(e, l.id, "efectivo", undefined, 1)).toBe(e);
  });
});

describe("qué importe entra (lo miran el equipo y el servidor)", () => {
  const MAL = "El precio va en pesos enteros, mayor que cero y hasta $10.000.000.";
  it.each([[1, null], [TOPE_PESOS, null], [undefined, null], [0, MAL], [-5, MAL], [1.5, MAL], [TOPE_PESOS + 1, MAL]])("%s: %s", (importe, motivo) => {
    const e = base();
    const { e: conAuto, l } = cargado(e);
    expect(admitir(e, pedir("cargarAuto", datos({ importe })))).toBe(motivo);
    expect(admitir(secarYListo(conAuto, l.id), pedir("cobrar", { lavadoId: l.id, medio: "efectivo", importe }))).toBe(motivo);
  });
  it("es un número opcional", () => {
    expect(formaValida("cargarAuto", datos())).toBe(true);
    expect(formaValida("cargarAuto", { ...datos(), importe: 25000 })).toBe(true);
    expect(formaValida("cargarAuto", { ...datos(), importe: "25000" })).toBe(false);
    expect(formaValida("cobrar", { lavadoId: "x", medio: "efectivo", importe: 25000 })).toBe(true);
    expect(formaValida("cobrar", { lavadoId: "x", medio: "efectivo", importe: null })).toBe(false);
  });
});

/** El campo de total de lo dibujado, con lo que tiene escrito. */
const campo = (x: Arbol) => buscarNodo(x, (n) => n.type === "input" && n.props.inputMode === "numeric").props as { value: string; onChange: (ev: unknown) => void; onBlur: () => void };
const total = (x: Arbol) => buscarNodo(x, (n) => n.type === CampoTotal).props as unknown as Parameters<typeof CampoTotal>[0];

describe("el campo de total", () => {
  const ver = (cambio: object = {}) => {
    const setEscrito = vi.fn();
    const arbol = CampoTotal({ id: "t", valor: 49000, lista: 49000, escrito: undefined, setEscrito, ...cambio });
    return { arbol, setEscrito, t: texto(renderToStaticMarkup(arbol)), valor: campo(arbol).value };
  };
  it("sin tocar muestra el calculado, sin «De lista»", () => {
    expect(ver()).toMatchObject({ valor: "$49.000", t: "Total" });
  });
  it("si difiere, dice el de lista y deja volver, sin subrayado", () => {
    vi.stubGlobal("document", { getElementById: () => null });
    const { arbol, setEscrito, t, valor } = ver({ escrito: "45000" });
    expect(valor).toBe("45000");
    expect(t).toBe("Total De lista $49.000 Volver al de lista");
    expect(renderToStaticMarkup(arbol)).not.toContain("underline");
    tocar(arbol, "Volver al de lista");
    expect(setEscrito.mock.calls).toEqual([[undefined]]);
    expect(ver({ escrito: "49.000" }).t).toBe("Total");
  });
  it("cargado a mano, al cobrar vuelve al de lista escribiéndolo", () => {
    vi.stubGlobal("document", { getElementById: () => null });
    const { arbol, setEscrito, t, valor } = ver({ valor: 45000 });
    expect(valor).toBe("$45.000");
    expect(t).toContain("De lista $49.000");
    tocar(arbol, "Volver al de lista");
    expect(setEscrito.mock.calls).toEqual([["$49.000"]]);
  });
  it("al salir ordena lo escrito; lo que no es un monto queda como está", () => {
    const { arbol, setEscrito } = ver({ escrito: "45000" });
    campo(arbol).onBlur();
    expect(setEscrito.mock.calls).toEqual([["$45.000"]]);
    for (const escrito of [undefined, "abc", ""]) {
      const x = ver({ escrito });
      campo(x.arbol).onBlur();
      expect(x.setEscrito).not.toHaveBeenCalled();
    }
  });
});

describe("Cargar auto", () => {
  type Paso = (b: BorradorAuto, arbol: Arbol) => void;
  function carga(estado: Estado, ...pasos: Paso[]) {
    const hacer = vi.fn();
    const enfocado = vi.fn();
    vi.stubGlobal("document", { getElementById: (id: string) => ({ focus: () => enfocado(id) }), querySelector: () => null });
    let b!: BorradorAuto;
    const Carga = () => {
      b = useBorradorAuto(estado);
      return FormularioAuto({ estado, hacer, local: 1, borrador: b, alCargar: nada });
    };
    const arbol = usar(Carga, {}, ...pasos.map((p) => (x: Arbol) => p(b, x)));
    const trabajo = buscarNodo(arbol, (n) => n.type === TotalTrabajo);
    return { b, hacer, enfocado, pie: renderToStaticMarkup(trabajo), datos: hacer.mock.calls[0]?.[0].datos as DatosAuto | undefined };
  }
  const completar: Paso[] = [
    (b) => b.escribirPatente("AB123CD"),
    (b) => b.escribirTelefono("3516120000"),
    (b) => b.escribirNombre("Rita"),
    (b) => b.setServicio("tradicional"),
    (b) => b.setSalida("18:30"),
  ];
  const enviar: Paso = (_, x) => (buscarNodo(x, (n) => n.type === "form").props.onSubmit as (ev: unknown) => void)({ preventDefault: nada, timeStamp: inicio() });

  it("sin tocar el total no manda importe; escrito, manda ese", () => {
    expect(carga(base(), ...completar, enviar).datos).not.toHaveProperty("importe");
    expect(carga(base(), ...completar, (b) => b.setTotal("25.000"), enviar).datos?.importe).toBe(25000);
    // Escribir el mismo que el calculado no es un precio a mano.
    expect(carga(base(), ...completar, (b) => b.setTotal("$30.000"), enviar).datos).not.toHaveProperty("importe");
    expect(carga(conPromo(), ...completar, (b) => b.setTotal("$24.000"), enviar).datos).not.toHaveProperty("importe");
  });
  it("escrito a mano, elegir otro servicio o adicional no lo pisa; la lista sí se mueve", () => {
    const { b, pie, datos } = carga(base(), ...completar, (x) => x.setTotal("25.000"), (x) => x.setServicio("premium"), (x) => x.setExtras(["motor"]), enviar);
    expect(datos?.importe).toBe(25000);
    expect(b.total).toBeUndefined(); // se vació al cargar
    expect(pie).not.toContain("De lista");
    const { pie: antes } = carga(base(), ...completar, (x) => x.setTotal("25.000"), (x) => x.setServicio("premium"), (x) => x.setExtras(["motor"]));
    expect(antes).toContain('value="25.000"');
    expect(texto(antes)).toContain("De lista $78.000 Volver al de lista");
  });
  it.each([["", "Poné el monto en pesos, por ejemplo 12.500."], ["0", "Poné el precio en pesos, por ejemplo 30.000."], ["99999999", "Es demasiado: el máximo es $10.000.000."]])("«%s» no carga: error en el campo", (escrito, error) => {
    const { b, hacer, enfocado, pie } = carga(base(), ...completar, (x) => x.setTotal(escrito), enviar);
    expect(hacer).not.toHaveBeenCalled();
    expect(b.errores).toEqual({ importe: error });
    expect(enfocado.mock.calls).toEqual([["campo-importe"]]);
    expect(pie).toContain(error);
    // Al corregirlo, el error se va.
    expect(carga(base(), ...completar, (x) => x.setTotal(escrito), enviar, (x) => x.setTotal("100")).b.errores.importe).toBeUndefined();
  });
  it("junto con los demás errores", () => {
    const { b } = carga(base(), (x) => x.setServicio("tradicional"), (x) => x.setTotal("0"), enviar);
    expect(Object.keys(b.errores)).toEqual(expect.arrayContaining(["patente", "salida", "importe"]));
  });
  it("sin hora ni servicio, el foco va a la hora, que está primero", () => {
    const r = carga(base(), ...completar.slice(0, 3), enviar);
    expect(Object.keys(r.b.errores)).toEqual(expect.arrayContaining(["salida", "servicio"]));
    expect(r.enfocado.mock.calls).toEqual([["campo-salida"]]);
  });
});

describe("Cobrar", () => {
  const { e, l } = (() => {
    const c = cargado(base());
    const e = secarYListo(c.e, c.l.id, false);
    return { e, l: de(e, c.l.id) };
  })();
  const props = { id: "medios-x", lavado: l, lista: 30000, cuentas: ["Santander"] };
  const pagar = (escrito: string | undefined, medio = "efectivo", cuenta?: string) => {
    const enfocado = vi.fn();
    vi.stubGlobal("document", { getElementById: (id: string) => ({ focus: () => enfocado(id) }) });
    const alCobrar = vi.fn();
    const fin = usar(CobrarAuto, { ...props, alCobrar }, (x) => total(x).setEscrito(escrito), (x) => (buscarNodo(x, (n) => n.type === MediosDePago).props.alCobrar as (...a: unknown[]) => void)({ timeStamp: 1 }, medio, cuenta));
    return { alCobrar, enfocado, error: total(fin).error };
  };
  it("el campo va antes que los medios y manda lo escrito", () => {
    const tipos = nodos(usar(CobrarAuto, { ...props, alCobrar: nada })).map((n) => n.type);
    expect(tipos.indexOf(CampoTotal)).toBeLessThan(tipos.indexOf(MediosDePago));
    expect(pagar(undefined).alCobrar.mock.calls).toEqual([[{ timeStamp: 1 }, "efectivo", undefined, undefined]]);
    expect(pagar("27.500", "transferencia", "Santander").alCobrar.mock.calls).toEqual([[{ timeStamp: 1 }, "transferencia", "Santander", 27500]]);
    expect(pagar("30000").alCobrar.mock.calls).toEqual([[{ timeStamp: 1 }, "efectivo", undefined, undefined]]);
  });
  it("con un total que no vale no cobra y lo dice en el campo", () => {
    const r = pagar("0");
    expect(r.alCobrar).not.toHaveBeenCalled();
    expect(r.error).toBe("Poné el precio en pesos, por ejemplo 30.000.");
    expect(r.enfocado.mock.calls).toEqual([["medios-x-total"]]);
  });
  it("está en la hoja del auto y en Caja, y la confirmación dice lo cobrado", () => {
    expect(html(HojaDelAuto, { estado: e, hacer: nada, vista: { lavado: l, paso: "cobrar" }, ir: nada, cerrar: nada })).toContain(`value="${pesos(30000)}"`);
    const hacer = vi.fn();
    const p = { estado: e, local: 1 as const, rol: 1 as const, hacer, editar: nada };
    const fila = (x: Arbol) => buscarNodo(x, (n) => "alAbrir" in n.props).props as { alAbrir: (ev: unknown) => void; alCobrar: (...a: unknown[]) => void; abierta: boolean };
    const abierta = usar(MovimientosDeHoy, p, (x) => fila(x).alAbrir({ timeStamp: 1 }));
    expect(renderToStaticMarkup(abierta)).toContain(`value="${pesos(30000)}"`);
    usar(MovimientosDeHoy, p, (x) => fila(x).alCobrar({ timeStamp: 1 }, "efectivo", undefined, 27500));
    expect(hacer.mock.calls[0]).toEqual([
      { tipo: "cobrar", datos: { lavadoId: l.id, medio: "efectivo", importe: 27500 } },
      { texto: `${l.patente}: $27.500 cobrados, Efectivo.`, deshacer: { tipo: "deshacerCobro", datos: { lavadoId: l.id } } },
    ]);
    usar(MovimientosDeHoy, p, (x) => fila(x).alCobrar({ timeStamp: 1 }, "efectivo"));
    expect(hacer.mock.calls[1][0].datos).toEqual({ lavadoId: l.id, medio: "efectivo" });
  });
  it("cargado a mano, ofrece el de lista", () => {
    const c = cargado(base(), { importe: 25000 });
    const listo = secarYListo(c.e, c.l.id, false);
    const h = html(HojaDelAuto, { estado: listo, hacer: nada, vista: { lavado: de(listo, c.l.id), paso: "cobrar" }, ir: nada, cerrar: nada });
    expect(h).toContain('value="$25.000"');
    expect(texto(h)).toContain("De lista $30.000");
  });
  it("con promo y precio a mano, el de lista es el mismo que al cargar, en la hoja y en Caja", () => {
    const c = cargado(conPromo(), { importe: 22000 });
    const listo = secarYListo(c.e, c.l.id, false);
    const h = html(HojaDelAuto, { estado: listo, hacer: nada, vista: { lavado: de(listo, c.l.id), paso: "cobrar" }, ir: nada, cerrar: nada });
    expect(texto(h)).toContain("De lista $24.000");
    const caja = usar(MovimientosDeHoy, { estado: listo, local: 1 as const, rol: 1 as const, hacer: nada, editar: nada }, (x) => (buscarNodo(x, (n) => "alAbrir" in n.props).props.alAbrir as (ev: unknown) => void)({ timeStamp: 1 }));
    expect(texto(renderToStaticMarkup(caja))).toContain("De lista $24.000");
  });
});

describe("en el servidor (PGlite)", () => {
  let bd: BaseDePrueba;
  let enc: Contexto;
  const HORA = Date.UTC(2026, 11, 10, 12);
  const SERVIDOR = new Date(HORA + 13 * 60 * 60_000);
  let u = 0;
  const comando = (tipo: string, d: unknown) => ({ id: `00000000-0000-4000-8000-${String(++u).padStart(12, "0")}`, tipo, datos: d, hora: HORA + u * MINUTO });
  const mandar = async (...cs: ReturnType<typeof comando>[]) => (await procesarComandos(bd.db, enc, cs, SERVIDOR)).map((r) => r.motivo);
  const estado = async () => (await cargarEstado(accesoA(bd.db))).estado;
  beforeAll(async () => {
    bd = await crearBaseDePrueba();
    const id = await crearUsuarioDePrueba(bd.db, "enc@precio.test", { rol: "encargado", local: 1 });
    enc = (await accesoA(bd.db).contextoDe({ user: { id } }))!;
  });
  afterAll(() => bd.cerrar());

  it("lo guardado sin `importe` da lo de siempre (promo, corregir el servicio, cobrar y deshacer); lo nuevo se rechaza o se guarda", async () => {
    const promo = comando("crearPromo", { local: 1, promo: { tipo: "unDia", dia: inicioDelDia(HORA), descuento: 20 } });
    const viejo = comando("cargarAuto", datos({ patente: "AB123CD" }));
    const lavadoId = viejo.id;
    const lote = [promo, viejo, comando("cambiarServicio", { lavadoId, servicio: "premium", extras: [] }), comando("pasarASecado", { lavadoId }), comando("marcarListo", { lavadoId, avisar: false }), comando("cobrar", { lavadoId, medio: "efectivo" }), comando("deshacerCobro", { lavadoId }), comando("cobrar", { lavadoId, medio: "debito" })];
    expect(await mandar(...lote)).toEqual(Array(8).fill(null));
    expect(de(await estado(), lavadoId)).toEqual({
      id: lavadoId, clienteId: `${lavadoId}:cliente`, patente: "AB123CD", local: 1, servicio: "premium", extras: [], importe: 46400, entro: viejo.hora,
      salida: inicioDelDia(HORA) + 18 * 60 * MINUTO, secado: lote[3].hora, listo: lote[4].hora, avisado: false, cobro: { medio: "debito", hora: lote[7].hora },
    });

    const antes = await estado();
    for (const importe of [0, 1.5, TOPE_PESOS + 1]) expect((await mandar(comando("cargarAuto", datos({ importe }))))[0]).toMatch(/^El precio va/);
    expect((await estado()).lavados).toEqual(antes.lavados);
    const nuevo = comando("cargarAuto", datos({ importe: 45000 }));
    const suyo = { lavadoId: nuevo.id };
    expect(await mandar(nuevo, comando("pasarASecado", suyo), comando("marcarListo", { ...suyo, avisar: false }), comando("cobrar", { ...suyo, medio: "efectivo", importe: 40000 }))).toEqual([null, null, null, null]);
    expect(de(await estado(), nuevo.id).importe).toBe(40000);
    await mandar(comando("deshacerCobro", suyo));
    expect(de(await estado(), nuevo.id)).toMatchObject({ importe: 45000, precioCalculado: 24000, cobro: null });
    expect((await estado()).fallidas).toBeUndefined();
  });
});
