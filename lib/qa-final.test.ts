// QA final antes de instalar (odd/tasks/qa-final.md, T1). S3 y S4, en `toques.test.ts`.
import { readFileSync } from "node:fs";
import { createElement, type ComponentProps, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CifrasCaja } from "@/components/CabeceraCaja";
import { CambiarServicio } from "@/components/AccionesDelAuto";
import { AjustesCuentas } from "@/components/AjustesCuentas";
import { FichaCliente } from "@/components/FichaCliente";
import { FilaPendiente } from "@/components/FilasCaja";
import { FormularioAuto } from "@/components/FormularioAuto";
import { FormularioGasto } from "@/components/FormularioGasto";
import { FranjaSalidas } from "@/components/FranjaSalidas";
import { MovimientosDeHoy } from "@/components/MovimientosDeHoy";
import { Opciones } from "@/components/Opciones";
import { PantallaAjustes } from "@/components/PantallaAjustes";
import { PantallaDetailing } from "@/components/PantallaDetailing";
import { PantallaMostrador } from "@/components/PantallaMostrador";
import { admitir, intentar, pedir, type Comando } from "./comandos";
import { YA_PARA_RETIRAR, cierreDelDia, cifrasDeCaja, paraRetirar, porCobrarDe, renglonParaRetirar } from "./consultas";
import { SERVICIO_DETAILING } from "./detailing";
import { ERROR_HORA_PASADA, horaPasada, proximasSalidas } from "./estimacion";
import { finanzas } from "./finanzas";
import { DIA, MINUTO } from "./formato";
import { hojaDeCaja } from "./imprimir-caja";
import { lugaresLibres } from "./lugares";
import { HOY, vacio } from "./pruebas/locales";
import { boton, buscarNodo, nodos, tocar, usar } from "./pruebas/tocar";
import { formaValida } from "./servidor/forma";
import { autorizar, localQueToca } from "./servidor/permisos";
import type { Estado, Gasto, Lavado, Rol } from "./tipos";

afterEach(() => vi.unstubAllGlobals());
const a = (h: number, m = 0) => HOY + (h * 60 + m) * MINUTO;
let n = 0;
const comando = (tipo: string, datos: unknown, hora: number) => ({ id: `q${++n}`, tipo, datos, hora, local: null }) as Comando;
function hacer(e: Estado, tipo: string, datos: unknown, hora: number): Estado {
  const r = intentar(e, comando(tipo, datos, hora));
  if (!r.ok) throw new Error(`${tipo}: ${r.motivo}`);
  return r.estado;
}
const auto = (cambio: object = {}) => ({ patente: "AB123CD", telefono: "3516120000", servicio: "tradicional", local: 2, nombre: "Rita Paz", salida: "19:00", ...cambio });
const html = <P extends object>(C: ComponentType<P>, props: P) => renderToStaticMarkup(createElement(C, props));
const texto = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const nada = () => {};

/** Un auto listo a las 18:40 y sin cobrar, mirado mañana a las 9. */
function deAyer(cambio: object = {}) {
  let e = hacer(vacio(), "cargarAuto", auto(cambio), a(18));
  const { id, detailing } = e.lavados[0];
  if (!detailing) e = hacer(e, "pasarASecado", { lavadoId: id }, a(18, 20));
  e = hacer(e, "marcarListo", { lavadoId: id, avisar: false }, a(18, 40));
  e = hacer(e, "cerrarDia", { dia: HOY, manda: false }, a(21));
  const maniana = { ...e, ahora: a(33) };
  return { e: maniana, id, l: maniana.lavados[0] };
}

describe("S1: lo no cobrado sigue hasta que se cobra o se anula", () => {
  it("al otro día (y una semana después) está en «Para retirar», «Falta cobrar», la hoja y Finanzas, con el mismo total", () => {
    const { e, id, l } = deAyer();
    for (const x of [e, { ...e, ahora: e.ahora + 7 * DIA }]) {
      expect(paraRetirar(x, 2).map((y) => y.id)).toEqual([id]);
      expect(paraRetirar(x, 1)).toEqual([]);
      expect(porCobrarDe(x, 2)).toEqual({ autos: 1, total: l.importe });
      expect(cierreDelDia(x).porCobrar).toBe(l.importe);
      expect(hojaDeCaja(x, 2).faltaCobrar).toEqual({ autos: 1, total: l.importe });
      for (const p of ["hoy", "semana", "mes"] as const) {
        expect(finanzas(x, 2, p).porCobrar).toBe(l.importe);
        expect(finanzas(x, "ambos", p).porCobrar).toBe(l.importe);
        expect(finanzas(x, 1, p).porCobrar).toBe(0);
      }
    }
  });
  it("se cobra y cuenta en la caja del día en que se cobra; al deshacer, vuelve", () => {
    const { e, id, l } = deAyer();
    const cobrado = hacer(e, "cobrar", { lavadoId: id, medio: "efectivo" }, a(33));
    expect(cierreDelDia(cobrado).locales[1]).toMatchObject({ cobrado: l.importe, enCaja: l.importe, porCobrar: 0 });
    expect(cierreDelDia({ ...cobrado, ahora: a(21) }).cobrado).toBe(0);
    expect(paraRetirar(cobrado, 2)).toEqual([]);
    expect(paraRetirar(hacer(cobrado, "deshacerCobro", { lavadoId: id }, a(33, 5)), 2)).toHaveLength(1);
  });
  it("se anula, vuelve de etapa y cambia de servicio como uno de hoy; la patente sigue bloqueada", () => {
    const { e, id } = deAyer();
    expect(paraRetirar(hacer(e, "anularLavado", { lavadoId: id }, a(33)), 2)).toEqual([]);
    expect(hacer(e, "volverEtapa", { lavadoId: id }, a(33)).lavados[0].listo).toBeNull();
    expect(hacer(e, "cambiarServicio", { lavadoId: id, servicio: "premium", extras: [] }, a(33)).lavados[0].servicio).toBe("premium");
    expect(admitir(e, pedir("cargarAuto", auto() as never))).toBe(YA_PARA_RETIRAR);
  });
  it("dice qué día quedó listo; el de hoy, solo la hora", () => {
    const { e, l } = deAyer();
    expect(renglonParaRetirar(l, a(20))).toBe("listo 18:40 · sin avisar");
    expect(renglonParaRetirar(l, e.ahora)).toBe("listo martes 8/12 18:40 · sin avisar");
    expect(texto(html(PantallaMostrador, { estado: e, local: 2, hacer: nada }))).toContain("Para retirar 1");
    const det = deAyer({ servicio: SERVICIO_DETAILING });
    expect(texto(html(PantallaDetailing, { estado: det.e, local: 2, hacer: nada }))).toContain("listo martes 8/12 18:40");
    const fila = { lavado: l, trabajo: "Tradicional", abierta: false, alAbrir: nada, alCerrar: nada, alCobrar: nada, cuentas: [] };
    const vieja = html(FilaPendiente, { ...fila, ahora: e.ahora });
    expect(vieja).toContain('title="listo martes 8/12 18:40"');
    expect(texto(vieja)).toContain(" 8/12 ");
    expect(texto(vieja)).toContain("listo martes 8/12 18:40");
    expect(texto(html(FilaPendiente, { ...fila, ahora: a(20) }))).not.toContain("8/12");
  });
});

describe("S2: los gastos conjuntos son del dueño", () => {
  const conjunto: Gasto = { id: "g1", local: "ambos", concepto: "Contador", monto: 5000, medio: "efectivo", categoria: "otro", hora: a(10) };
  const estado: Estado = { ...vacio(), ahora: a(11), gastos: [conjunto, { ...conjunto, id: "g2", local: 2, concepto: "Agua" }] };
  it.each([["al cargar", null], ["al corregir", estado.gastos[1]]] as const)("%s, el encargado no ve «Los dos locales»; el dueño sí", (_n, editando) => {
    const form = (rol: Rol) => texto(html(FormularioGasto, { estado, local: 2, rol, hacer: nada, editando: editando as Gasto | null, alTerminar: nada }));
    expect(form("dueno")).toContain("Los dos locales");
    expect(form("dueno")).toContain("De qué local");
    expect(form(2)).not.toContain("Los dos locales");
    expect(form(2)).not.toContain("De qué local");
  });
  it("el encargado no ve «Editar» ni «Anular» en el conjunto, y sí en el suyo; el dueño, en los dos", () => {
    const lista = (rol: Rol) => html(MovimientosDeHoy, { estado, local: 2, rol, hacer: nada, editar: nada, escritorio: true });
    for (const accion of ["Editar", "Anular"]) {
      expect(lista(2)).not.toContain(`${accion} Contador`);
      expect(lista(2)).toContain(`${accion} Agua`);
      expect(lista("dueno")).toContain(`${accion} Contador`);
    }
  });
});

describe("S5: en el celular nada se corre de costado", () => {
  it("la franja contiene sus textos ocultos", () => {
    const e = hacer(vacio(), "cargarAuto", auto(), a(18));
    expect(html(FranjaSalidas, { estado: e, local: 2, verTodas: nada })).toMatch(/<ol class="[^"]*\brelative\b/);
  });
  it("las opciones pueden achicarse y cortar el renglón; con cuatro o más, de a dos en el celular", () => {
    const opciones = (cuantas: number, texto: string) => html(Opciones, { nombre: "x", rotulo: "x", valor: 0, alCambiar: nada, opciones: Array.from({ length: cuantas }, (_, i) => ({ valor: i, texto: `${i} ${texto}` })) } satisfies ComponentProps<typeof Opciones<number>>);
    expect(opciones(2, "Opción larga")).toMatch(/<fieldset class="[^"]*\bmin-w-0\b/);
    expect(opciones(2, "Opción larga")).toContain("max-sm:whitespace-normal");
    expect(opciones(2, "Opción larga")).not.toContain("max-sm:grid-cols-2");
    expect(opciones(5, "Opción larga")).toContain("max-sm:grid-cols-2");
    expect(opciones(5, "%")).not.toContain("max-sm:grid-cols-2");
  });
});

describe("S6: «Próximas salidas», solo los que siguen adentro", () => {
  it("un listo de hoy sin cobrar no está; el que sigue adentro, sí", () => {
    const uno = hacer(vacio(), "cargarAuto", auto(), a(18));
    const id = uno.lavados[0].id;
    const dos = hacer(uno, "cargarAuto", auto({ patente: "AC456DE", telefono: "3516120001" }), a(18, 1));
    const seco = hacer(dos, "pasarASecado", { lavadoId: id }, a(18, 20));
    expect(proximasSalidas(seco, 2)).toHaveLength(2);
    const listo = hacer(seco, "marcarListo", { lavadoId: id, avisar: false }, a(18, 40));
    expect(proximasSalidas(listo, 2).map((x) => x.lavado.patente)).toEqual(["AC456DE"]);
  });
});

describe("S7: una hora de retiro que ya pasó", () => {
  const ahora = a(18, 30) + 40_000;
  it("compara minutos enteros: la de ahora vale", () => {
    expect(horaPasada("18:29", ahora)).toBe(true);
    expect(horaPasada("18:30", ahora)).toBe(false);
    expect(horaPasada("18:31", ahora)).toBe(false);
    expect(horaPasada("", ahora)).toBe(false);
    expect(horaPasada("cualquiera", ahora)).toBe(false);
  });

  function enviar(cambio: object) {
    vi.stubGlobal("document", { getElementById: () => null, querySelector: () => null });
    const manda = vi.fn();
    const setErrores = vi.fn();
    const borrador = {
      patente: "AB123CD", telefono: "3516120000", servicio: "tradicional", extras: [], nota: "", nombre: "Rita", modelo: "", salida: "18:29", esperaEnLocal: false,
      masAbierto: false, errores: {}, porTelefono: [], guardado: "", vaciar: nada, setErrores, ...cambio,
    } as never;
    usar(FormularioAuto, { estado: { ...vacio(), ahora }, hacer: manda, local: 2 as const, borrador, alCargar: nada }, (x) =>
      (buscarNodo(x, (y) => y.type === "form").props.onSubmit as (ev: unknown) => void)({ preventDefault: nada }));
    return { manda, errores: setErrores.mock.calls.at(-1)?.[0] };
  }
  it("al cargar no entra y lo dice en el campo de hora, junto con los demás errores", () => {
    expect(ERROR_HORA_PASADA).toBe("Esa hora ya pasó. Poné a qué hora lo retira.");
    const mal = enviar({});
    expect(mal.manda).not.toHaveBeenCalled();
    expect(mal.errores).toEqual({ salida: ERROR_HORA_PASADA });
    expect(enviar({ nombre: "" }).errores).toEqual({ salida: ERROR_HORA_PASADA, nombre: "Poné el nombre del cliente." });
  });
  it("la hora de ahora, «Espera en el local» y el detailing entran", () => {
    for (const c of [{ salida: "18:30" }, { esperaEnLocal: true }, { servicio: SERVICIO_DETAILING }]) expect(enviar(c).manda).toHaveBeenCalledTimes(1);
  });
  it("de Detailing a lavado tampoco entra", () => {
    const estado = { ...hacer(vacio(), "cargarAuto", auto({ servicio: SERVICIO_DETAILING }), a(10)), ahora };
    const guardar = (salida: string) => {
      const manda = vi.fn();
      const campo = (x: Parameters<typeof nodos>[0]) => buscarNodo(x, (y) => "setSalida" in y.props).props as { setSalida: (v: string) => void; error?: string };
      const fin = usar(CambiarServicio, { lavado: estado.lavados[0], estado, hacer: manda, cerrar: nada }, (x) => tocar(x, "Tradicional"), (x) => campo(x).setSalida(salida), (x) => tocar(x, "Guardar"));
      return { manda, error: campo(fin).error };
    };
    expect(guardar("18:29")).toMatchObject({ error: ERROR_HORA_PASADA });
    expect(guardar("18:29").manda).not.toHaveBeenCalled();
    expect(guardar("18:30").manda).toHaveBeenCalledTimes(1);
  });
  it("`admitir` y el reductor siguen aceptando una hora pasada (sin internet, otro reloj)", () => {
    const e = { ...vacio(), ahora };
    const datos = auto({ salida: "08:00" });
    expect(admitir(e, pedir("cargarAuto", datos as never))).toBeNull();
    expect(intentar(e, comando("cargarAuto", datos, ahora)).ok).toBe(true);
    const det = hacer(e, "cargarAuto", auto({ servicio: SERVICIO_DETAILING }), ahora);
    const cambio = { lavadoId: det.lavados[0].id, servicio: "tradicional", extras: [], salida: "08:00" };
    expect(admitir(det, pedir("cambiarServicio", cambio))).toBeNull();
    expect(intentar(det, comando("cambiarServicio", cambio, ahora)).ok).toBe(true);
  });
});

describe("S8: corregir el WhatsApp de un cliente", () => {
  const MAL = "Poné el celular con característica, por ejemplo 351 555 1234.";
  const dos = () => hacer(hacer(vacio(), "cargarAuto", auto(), a(10)), "cargarAuto", auto({ patente: "AC456DE", telefono: "3516120001", nombre: "Leo Sosa" }), a(10, 1));
  const corregir = (e: Estado, telefono: string, clienteId = e.clientes[0].id) => intentar(e, comando("corregirTelefono", { clienteId, telefono }, a(11)));
  it("lo guarda como en la carga (con 0 y 15) y no toca nada más", () => {
    const e = dos();
    const r = corregir(e, "0351 15 612-9999");
    if (!r.ok) throw new Error(r.motivo);
    expect(r.estado).toEqual({ ...e, ahora: a(11), clientes: [{ ...e.clientes[0], telefono: "3516129999" }, e.clientes[1]] });
  });
  it("mal escrito, el error de la carga; el de otro, dice de quién es (o su número si no tiene nombre)", () => {
    const e = dos();
    expect(corregir(e, "123")).toEqual({ ok: false, motivo: MAL });
    expect(corregir(e, "3516120001")).toEqual({ ok: false, motivo: "Ese WhatsApp ya es de Leo Sosa." });
    const sinNombre = { ...e, clientes: e.clientes.map((c, i) => (i === 1 ? { ...c, nombre: null } : c)) };
    expect(corregir(sinNombre, "3516120001")).toEqual({ ok: false, motivo: "Ese WhatsApp ya es de 3516120001." });
    expect(corregir(e, "3516120000").ok).toBe(false);
    expect(corregir(e, "3516129999", "nadie").ok).toBe(false);
  });
  it("lo puede mandar el encargado, como el nombre; la forma se revisa", () => {
    const e = dos();
    const c = comando("corregirTelefono", { clienteId: e.clientes[0].id, telefono: "3516129999" }, a(11));
    expect([autorizar(1, e, c), autorizar(2, e, c), autorizar("dueno", e, c), localQueToca(e, c)]).toEqual([null, null, null, null]);
    expect(formaValida("corregirTelefono", c.datos)).toBe(true);
    expect(formaValida("corregirTelefono", { clienteId: "x", telefono: 351 })).toBe(false);
  });
  it("en la ficha: el mismo número no se guarda, el error va al lado y el bueno se manda", () => {
    const e = { ...dos(), ahora: a(11) };
    const manda = vi.fn();
    const props = { estado: e, local: 2 as const, hacer: manda, cliente: e.clientes[0], volver: nada };
    type X = Parameters<typeof nodos>[0];
    const escribir = (v: string) => (x: X) => (buscarNodo(x, (y) => y.props.id === "ficha-telefono").props.onChange as (ev: unknown) => void)({ target: { value: v } });
    const guardar = (x: X) => (nodos(x).filter((y) => y.type === "form")[1].props.onSubmit as (ev: unknown) => void)({ preventDefault: nada });
    expect(boton(usar(FichaCliente, props, escribir("0351 15 612-0000")), "Guardar WhatsApp").props.disabled).toBe(true);
    const error = (x: X) => buscarNodo(x, (y) => y.props.id === "error-ficha-telefono").props.texto;
    vi.stubGlobal("document", { getElementById: () => null });
    expect(error(usar(FichaCliente, props, escribir("3516120001"), guardar))).toBe("Ese WhatsApp ya es de Leo Sosa.");
    expect(error(usar(FichaCliente, props, escribir("12"), guardar))).toBe(MAL);
    expect(manda).not.toHaveBeenCalled();
    usar(FichaCliente, props, escribir("351 612 9999"), guardar);
    expect(manda.mock.calls[0][0]).toEqual({ tipo: "corregirTelefono", datos: { clienteId: e.clientes[0].id, telefono: "351 612 9999" } });
  });
});

describe("S9: el cierre no termina la cola de después de las 21", () => {
  const cargar = (e: Estado, k: number, hora: number) => hacer(e, "cargarAuto", auto({ patente: `AB${100 + k}CD`, telefono: `35161200${10 + k}` }), hora);
  const cerrar = (e: Estado) => hacer(e, "cerrarDia", { dia: HOY, manda: false }, a(21, 30));
  const LUGARES = vacio().locales[2].lugares;

  it("todos después de las 21 y sin lugar: siguen lavándose y en cola", () => {
    let e = vacio();
    for (let i = 0; i <= LUGARES; i++) e = cargar(e, i, a(21, 5));
    const cerrado = cerrar(e);
    expect(cerrado.lavados).toEqual(e.lavados);
  });
  it("si el cierre libera lugares, entran a la hora en que corre, sin pasarse del cupo; repetirlo no cambia nada", () => {
    let e = vacio();
    for (let i = 0; i < LUGARES; i++) e = cargar(e, i, a(20, 50));
    for (let i = 0; i <= LUGARES; i++) e = cargar(e, 50 + i, a(21, 5));
    const cerrado = cerrar(e);
    const tarde = cerrado.lavados.slice(LUGARES);
    expect(cerrado.lavados.slice(0, LUGARES).every((l) => l.listo !== null)).toBe(true);
    expect(tarde.every((l) => l.listo === null)).toBe(true);
    expect(tarde.filter((l) => !l.esperando).map((l) => l.empezo)).toEqual(Array(LUGARES).fill(a(21, 30)));
    expect(tarde.filter((l) => l.esperando)).toHaveLength(1);
    expect(lugaresLibres(cerrado, 2)).toBe(0);
    expect(intentar(cerrado, comando("cerrarDia", { dia: HOY, manda: false }, a(21, 40))).ok).toBe(false);
  });
  it("sin nadie después de las 21, termina a todos con las horas de siempre", () => {
    let e = vacio();
    for (let i = 0; i <= LUGARES; i++) e = cargar(e, i, a(17));
    const horas = cerrar(e).lavados.map((l: Lavado) => [l.empezo ?? l.entro, l.listo, l.esperando]);
    // El de la cola empieza a las 21 (nunca antes de ahora) y ahí termina.
    expect(horas).toEqual([...Array(LUGARES).fill([a(17), a(17, 30), undefined]), [a(21), a(21), undefined]]);
  });
});

describe("S10: un error en Ajustes saca la confirmación anterior", () => {
  it("si el cambio no vale, se limpia; si vale, no", () => {
    const limpiar = vi.fn();
    const manda = vi.fn();
    const props = { estado: vacio(), local: 1 as const, hacer: manda, cambiarClave: nada, limpiarNovedad: limpiar };
    const aplicar = (precio: string) => (x: Parameters<typeof nodos>[0]) =>
      (buscarNodo(x, (y) => "aplicar" in y.props).props.aplicar as (p: unknown, t: string) => unknown)(pedir("crearServicio", { local: 1, datos: { nombre: "Motos", descripcion: "", precio } }), "Listo.");
    usar(PantallaAjustes, props, aplicar("no"));
    expect([limpiar.mock.calls.length, manda.mock.calls.length]).toEqual([1, 0]);
    usar(PantallaAjustes, props, aplicar("9000"));
    expect([limpiar.mock.calls.length, manda.mock.calls.length]).toEqual([1, 1]);
  });
  it("también en Cuentas, que valida aparte", () => {
    vi.stubGlobal("document", { getElementById: () => null });
    const limpiar = vi.fn();
    usar(AjustesCuentas, { estado: vacio(), hacer: nada, limpiarNovedad: limpiar }, (x) => (buscarNodo(x, (y) => y.type === "form").props.onSubmit as (ev: unknown) => void)({ preventDefault: nada }));
    expect(limpiar).toHaveBeenCalledTimes(1);
  });
});

describe("S11: la guía del encargado dice lo que hace la app", () => {
  const leer = (f: string) => readFileSync(new URL(`../docs/${f}`, import.meta.url), "utf8");
  const plano = (t: string) => t.replace(/\s+/g, " ").trim();
  const md = plano(leer("guia-encargado.md").replace(/^\s*(#+|\d+\.|-) /gm, "").replaceAll("**", ""));
  // En el html los títulos llevan su número: se saca de los dos.
  const sinNumero = (t: string) => t.replace(/(^| )\d+\. /g, "$1");
  const pagina = plano(leer("guia-encargado.html").replace(/^[\s\S]*<body>/, "").replace(/<\/?b>/g, "").replace(/<[^>]+>/g, " "));
  it("los dos archivos dicen lo mismo", () => {
    expect(sinNumero(pagina)).toBe(sinNumero(md));
  });
  it("con los nombres y las reglas de hoy", () => {
    for (const t of ["En cola", "¿A qué hora lo retira?", "Espera en el local", "⋯ Corregir", "Guardar WhatsApp", "Volver a", "Cambiar servicio", "Anular"]) expect(md).toContain(t);
    for (const t of ["Esperando", "Igual podés tocar Listo", "Lo retira a las"]) expect(md).not.toContain(t);
  });
});

// Lo que encontró la revisión independiente (L5).
describe("revisión: cierres atrasados y «Facturado»", () => {
  const cargar = (e: Estado, k: number, hora: number) => hacer(e, "cargarAuto", auto({ patente: `AC${100 + k}CD`, telefono: `35161300${10 + k}` }), hora);
  const listo = (e: Estado, k: number, hora: number) => {
    const lavadoId = e.lavados[k].id;
    return hacer(hacer(e, "pasarASecado", { lavadoId }, hora), "marcarListo", { lavadoId, avisar: false }, hora + MINUTO);
  };
  const cerrar = (e: Estado, dia: number, hora: number) => hacer(e, "cerrarDia", { dia, manda: false }, hora);

  it("el reporte de un día que se cierra tarde no suma lo que quedó listo después", () => {
    let e = listo(cargar(vacio(), 0, a(10)), 0, a(11));
    e = hacer(e, "cobrar", { lavadoId: e.lavados[0].id, medio: "efectivo" }, a(12));
    e = listo(cargar(e, 1, a(34)), 1, a(35));
    const antes = e.chatDueno.length;
    e = cerrar(cerrar(e, HOY, a(45, 1)), HOY + DIA, a(45, 1));
    const [uno, dos] = e.chatDueno.slice(antes).map((m) => m.texto);
    expect(uno).not.toContain("falta cobrar");
    expect(dos).toContain("falta cobrar");
  });
  it("al recuperar varios días, el que esperaba desde las 21:05 se termina el día siguiente, no a la hora del cron", () => {
    const LUGARES = vacio().locales[2].lugares;
    let e = vacio();
    for (let i = 0; i < LUGARES; i++) e = cargar(e, i, a(20, 50));
    e = cargar(e, 20, a(21, 5));
    const cron = a(48 + 9);
    e = cerrar(e, HOY, cron);
    expect(e.lavados.at(-1)?.empezo).toBeUndefined();
    e = cerrar(e, HOY + DIA, cron);
    expect(e.lavados.at(-1)?.listo).toBeLessThanOrEqual(a(45));
  });
  it("«Facturado» es de hoy; la deuda de otros días está solo en «Falta cobrar», con cuántos son", () => {
    const e = listo(cargar(vacio(), 0, a(10)), 0, a(11));
    const importe = e.lavados[0].importe;
    expect(cifrasDeCaja({ ...e, ahora: a(12) }, 2)).toMatchObject({ facturado: importe, autos: 1, porCobrar: importe, autosSinCobrar: 1, deOtrosDias: 0 });
    const manana = { ...e, ahora: a(33) };
    expect(cifrasDeCaja(manana, 2)).toMatchObject({ facturado: 0, autos: 0, porCobrar: importe, autosSinCobrar: 1, deOtrosDias: 1 });
    expect(renderToStaticMarkup(createElement(CifrasCaja, { estado: manana, local: 2 }))).toContain("1 auto de otros días");
  });
});
