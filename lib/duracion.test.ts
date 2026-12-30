// Duración al cargar (Tomás: «que pongan una hora y media de duración y que el
// sistema calcule solo el horario de salida»). La hora de retiro sale de la
// duración y el auto la lleva guardada: reemplaza al promedio de su servicio.
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CampoDuracion, CampoHoraSalida } from "@/components/DatosOpcionalesAuto";
import { FormularioAuto } from "@/components/FormularioAuto";
import { useBorradorAuto, type BorradorAuto } from "@/components/usarBorradorAuto";
import { cargarAuto, pasarASecado, type DatosAuto } from "./acciones";
import { cambiarServicio } from "./acciones/cambiar-servicio";
import { terminarTodos } from "./acciones/cierre";
import { ERROR_DURACION, ERROR_DURACION_DETAILING, listoDe, puedeEstar, semaforo } from "./estimacion";
import { admitir, intentar, pedir, probar, type Comando } from "./comandos";
import { SERVICIO_DETAILING } from "./detailing";
import { MINUTO, hora, inicioDelDia } from "./formato";
import { vacio } from "./pruebas/locales";
import { buscarNodo, nodos, tocar, usar, type Nodo } from "./pruebas/tocar";
import { cargarEstado } from "./servidor/comandos";
import { formaValida } from "./servidor/forma";
import { enlaceDeDemora, horaDeSalida } from "./tablero";
import type { Estado, Lavado } from "./tipos";

afterEach(() => vi.unstubAllGlobals());
const nada = () => {};
const DIA_0 = inicioDelDia(vacio().ahora);
const a = (h: number, m = 0) => DIA_0 + (h * 60 + m) * MINUTO;
/** A las 10:00, sin nadie adentro, con `lugares` de lavado. El secado, 15. */
function base(lugares = 3): Estado {
  const e = vacio();
  return { ...e, ahora: a(10), locales: { ...e.locales, 1: { ...e.locales[1], lugares } } };
}
const reloj = (e: Estado, h: number, m = 0): Estado => ({ ...e, ahora: a(h, m) });
const conSecado = (e: Estado, minutosSecado: number): Estado => ({ ...e, locales: { ...e.locales, 1: { ...e.locales[1], minutosSecado } } });
let n = 0;
const datos = (cambio: Partial<DatosAuto> = {}): DatosAuto => {
  const k = 100 + n++;
  return { patente: `AD${k}UR`, telefono: `3515550${k}`, servicio: "tradicional", local: 1, nombre: `Cliente ${k}`, salida: "18:00", ...cambio };
};
function cargado(e: Estado, cambio: Partial<DatosAuto> = {}) {
  const r = cargarAuto(e, datos(cambio));
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, l: r.estado.lavados.at(-1) as Lavado };
}
const listo = (e: Estado, l: Lavado) => hora(listoDe(e, e.lavados.find((x) => x.id === l.id) as Lavado) as number);
const cerrado = (e: Estado, l: Lavado) => terminarTodos(e, false).lavados.find((x) => x.id === l.id) as Lavado;

type Paso = (b: BorradorAuto, arbol: ReactNode) => void;
let toque = 0;
/** La carga entera: el borrador de verdad con su formulario. */
function carga(estado: Estado, ...pasos: Paso[]) {
  const hacer = vi.fn();
  vi.stubGlobal("document", { getElementById: () => null, querySelector: () => null });
  let b!: BorradorAuto;
  const Carga = () => {
    b = useBorradorAuto(estado);
    return FormularioAuto({ estado, hacer, local: 1, borrador: b, alCargar: nada });
  };
  const arbol = usar(Carga, {}, ...pasos.map((p) => (x: ReactNode) => p(b, x)));
  return { b, hacer, arbol, datos: hacer.mock.calls[0]?.[0].datos as DatosAuto | undefined };
}
const campo = (x: ReactNode, C: unknown) => nodos(x).find((y) => y.type === C) as Nodo | undefined;
const dibujado = <P>(x: ReactNode, C: (p: P) => ReactNode) => C(buscarNodo(x, (y) => y.type === C).props as P);
const elegir = (texto: string): Paso => (_, x) => tocar(dibujado(x, CampoDuracion), texto);
const enHora = (texto: string): Paso => (_, x) => tocar(dibujado(x, CampoHoraSalida), texto);
const escribirHora = (valor: string): Paso => (_, x) =>
  (buscarNodo(dibujado(x, CampoHoraSalida), (y) => y.type === "input").props.onChange as (ev: unknown) => void)({ target: { value: valor } });
const horaVisible = (x: ReactNode) => buscarNodo(dibujado(x, CampoHoraSalida), (y) => y.type === "input").props.value;
const elegidas = (x: ReactNode) => nodos(dibujado(x, CampoDuracion)).filter((y) => y.props["aria-pressed"] === true).map((y) => y.props.children);
const completar: Paso = (b) => {
  b.escribirPatente("AB123CD");
  b.setServicio("tradicional");
};
const persona: Paso = (b) => {
  b.escribirTelefono("3516120000");
  b.escribirNombre("Rita");
};
const enviar: Paso = (_, x) => (buscarNodo(x, (y) => y.type === "form").props.onSubmit as (ev: unknown) => void)({ preventDefault: nada, timeStamp: (toque += 60_000) });

describe("S1: el campo «Duración»", () => {
  it("está justo arriba de «Hora de retiro», con seis opciones de un toque, y lo demás queda", () => {
    const { arbol } = carga(base());
    const tipos = nodos(arbol).map((y) => y.type);
    expect(tipos.indexOf(CampoHoraSalida as never)).toBe(tipos.indexOf(CampoDuracion as never) + 1);
    const x = dibujado(arbol, CampoDuracion);
    expect(nodos(x).filter((y) => y.type === "button").map((y) => y.props.children)).toEqual(["30 min", "45 min", "1 h", "1 h 30", "2 h", "3 h"]);
    expect(nodos(x).some((y) => y.props.children === "Duración")).toBe(true);
    expect(nodos(dibujado(arbol, CampoHoraSalida)).filter((y) => y.type === "button").length).toBe(3);
    expect(elegidas(arbol)).toEqual([]);
  });
  it("tocar la elegida la saca, y con ella la hora que salió de ahí", () => {
    const con = carga(base(), elegir("1 h 30"));
    expect(elegidas(con.arbol)).toEqual(["1 h 30"]);
    expect(horaVisible(con.arbol)).toBe("11:30");
    const sin = carga(base(), elegir("1 h 30"), elegir("1 h 30"));
    expect(elegidas(sin.arbol)).toEqual([]);
    expect(horaVisible(sin.arbol)).toBe("");
  });
  it("es opcional: sin duración, la carga manda lo mismo que antes", () => {
    const { datos: d } = carga(base(), completar, persona, enHora("11:00"), enviar);
    expect(d).toEqual({ patente: "AB123CD", telefono: "3516120000", servicio: "tradicional", local: 1, extras: [], nombre: "Rita", modelo: "", salida: "11:00" });
  });
});

describe("S2 y S5: la hora calculada", () => {
  it("con lugar: ahora más la duración, que ya incluye el secado, de 5 en 5", () => {
    expect(hora(puedeEstar(base(), 1, "tradicional", 90))).toBe("11:30");
    expect(hora(puedeEstar(base(), 1, null, 90))).toBe("11:30");
    expect(hora(puedeEstar(reloj(base(), 10, 2), 1, "premium", 30))).toBe("10:35");
    expect(hora(puedeEstar(conSecado(base(), 40), 1, "premium", 30))).toBe("10:30");
  });
  it("sin lugar: desde que se libera uno, contando la fila", () => {
    const uno = cargado(base(1), { servicio: "tradicional" }).e; // libera 10:30
    expect(hora(puedeEstar(uno, 1, "tradicional", 90))).toBe("12:00");
    const dos = cargado(uno, { servicio: "intermedio" }).e; // de 10:30 a 11:10
    expect(hora(puedeEstar(dos, 1, null, 60))).toBe("12:10");
  });
  it("nunca pasa de 23:59, y el formulario lo dice", () => {
    const tarde = reloj(base(), 22, 30);
    expect(puedeEstar(tarde, 1, null, 180)).toBe(a(23, 59));
    const { arbol } = carga(tarde, elegir("3 h"));
    expect(horaVisible(arbol)).toBe("23:59");
    expect(nodos(arbol).some((y) => String(y.props.children).includes("Hoy no llega antes de medianoche"))).toBe(true);
  });
  it("sin duración, «Puede estar» da lo de siempre", () => {
    expect(hora(puedeEstar(base(), 1, "tradicional"))).toBe("10:45");
    expect(puedeEstar(base(), 1, null)).toBe(a(10));
  });
  it("en el formulario: la hora se ve al tocar, sigue editable y «Puede estar» dice la misma", () => {
    const { arbol, b } = carga(base(), elegir("2 h"));
    expect(horaVisible(arbol)).toBe("12:00");
    expect(campo(arbol, CampoHoraSalida)?.props.sugerida).toBe(a(12));
    expect(buscarNodo(dibujado(arbol, CampoHoraSalida), (y) => y.type === "input").props.disabled).toBe(false);
    expect(b.aMedias).toBe("la carga");
  });
  it("saca el error de la hora que faltaba", () => {
    expect(carga(base(), completar, persona, enviar).b.errores.salida).toBeTruthy();
    expect(carga(base(), completar, persona, enviar, elegir("1 h")).b.errores.salida).toBeUndefined();
  });
});

describe("S3: al día hasta cargar; la hora puesta a mano gana", () => {
  const cambia = (vivo: Estado, otro: Estado): Paso => () => void Object.assign(vivo, otro);
  it("sigue al reloj y a la fila, y se manda la última", () => {
    const vivo = base(1);
    const { arbol, datos: d } = carga(vivo, completar, persona, elegir("1 h 30"), cambia(vivo, reloj(vivo, 10, 20)), enviar);
    expect(d).toMatchObject({ salida: "11:50", duracion: 90 });
    expect(horaVisible(arbol)).toBe(""); // vaciada después de cargar
    const lleno = base(1);
    expect(horaVisible(carga(lleno, elegir("1 h"), cambia(lleno, cargado(lleno).e)).arbol)).toBe("11:30");
  });
  it.each([["escrita", escribirHora("17:10"), "17:10"], ["rápida", enHora("13:00"), "13:00"]] as const)("%s: queda y la duración sigue elegida", (_, poner, esperada) => {
    const vivo = base();
    const { arbol, datos: d } = carga(vivo, completar, persona, elegir("2 h"), poner, cambia(vivo, reloj(vivo, 10, 40)), enviar);
    expect(d).toMatchObject({ salida: esperada, duracion: 120 });
    expect(elegidas(arbol)).toEqual([]);
    const sinMandar = carga(base(), elegir("2 h"), poner);
    expect(elegidas(sinMandar.arbol)).toEqual(["2 h"]);
    expect(horaVisible(sinMandar.arbol)).toBe(esperada);
  });
  it("vale lo último que se tocó: elegir una duración vuelve a calcular; sacarla deja la hora a mano; «Puede estar» vuelve a la calculada", () => {
    expect(horaVisible(carga(base(), elegir("2 h"), escribirHora("17:10"), elegir("1 h")).arbol)).toBe("11:00");
    expect(horaVisible(carga(base(), escribirHora("17:10"), elegir("1 h 30")).arbol)).toBe("11:30");
    expect(horaVisible(carga(base(), elegir("2 h"), escribirHora("17:10"), elegir("2 h")).arbol)).toBe("17:10");
    const vivo = base();
    expect(horaVisible(carga(vivo, elegir("2 h"), escribirHora("17:10"), enHora("Puede estar 12:00"), cambia(vivo, reloj(vivo, 10, 10))).arbol)).toBe("12:10");
  });
  it("borrar la hora a mano la deja vacía, no la vuelve a poner", () => {
    expect(horaVisible(carga(base(), elegir("2 h"), escribirHora("")).arbol)).toBe("");
  });
  it("con «Espera en el local» va la calculada", () => {
    const { datos: d } = carga(base(), completar, persona, elegir("1 h"), enHora("Espera en el local"), enviar);
    expect(d).toMatchObject({ salida: "11:00", esperaEnLocal: true, duracion: 60 });
  });
});

describe("S4: la duración reemplaza al promedio de su servicio", () => {
  it("se guarda en el auto, en minutos; sin duración, no aparece el dato", () => {
    expect(cargado(base(), { duracion: 90 }).l.duracion).toBe(90);
    expect(cargado(base()).l).not.toHaveProperty("duracion");
  });
  it("listo estimado y semáforo", () => {
    const { e, l } = cargado(base(), { duracion: 90, salida: "11:30" });
    expect(listo(e, l)).toBe("11:30");
    expect(listo(reloj(e, 11), l)).toBe("11:30");
    // Pasó la hora de secarlo y sigue en Lavando: como hoy, le falta el secado.
    expect(listo(reloj(e, 11, 20), l)).toBe("11:35");
  });
  it("el que espera y los que vienen atrás: el lugar se ocupa hasta la duración menos el secado", () => {
    const uno = cargado(base(1), { duracion: 90 }); // lugar hasta 11:15
    const dos = cargado(uno.e, { duracion: 60, salida: "12:15" }); // hasta 12:00, listo 12:15
    const tres = cargado(dos.e, { salida: "13:00" }); // 30 + 15
    expect(dos.l.esperando).toBe(true);
    expect([listo(tres.e, uno.l), listo(tres.e, dos.l), listo(tres.e, tres.l)]).toEqual(["11:30", "12:15", "12:45"]);
  });
  it("más corta que el secado: el lugar no se ocupa y el auto está a la duración, sin correrse", () => {
    const { e, l } = cargado(conSecado(base(1), 30), { duracion: 30 });
    expect(listo(e, l)).toBe("10:30");
    expect(listo(reloj(e, 10, 12), l)).toBe("10:30");
    expect(listo(reloj(e, 10, 50), l)).toBe("10:50");
    expect(hora(puedeEstar(e, 1, null, 60))).toBe("11:00");
  });
  it("con un secado más largo que la duración, tampoco se corre", () => {
    const { e, l } = cargado(conSecado(base(1), 40), { duracion: 30 });
    expect(listo(e, l)).toBe("10:30");
    expect(listo(reloj(e, 10, 12), l)).toBe("10:30");
  });
  it("en Secado, lo de hoy: desde que pasó más el secado del local", () => {
    const { e, l } = cargado(base(), { duracion: 90 });
    expect(listo(pasarASecado(reloj(e, 10, 40), l.id), l)).toBe("10:55");
  });
  it("el WhatsApp de demora usa esa hora; la tarjeta muestra la de retiro, como siempre", () => {
    const { e, l } = cargado(base(), { duracion: 120, salida: "11:00" });
    expect(horaDeSalida(e, l)).toEqual({ hora: "11:00", dia: null, semaforo: "noLlega", enPalabras: "sale 11:00, no llega" });
    expect(decodeURIComponent(enlaceDeDemora(e, l) as string)).toContain("va a estar listo a las 12:00");
  });
  it("el cierre: listo a la duración; el que espera entra cuando se libera el lugar", () => {
    const uno = cargado(base(1), { duracion: 90 });
    expect(cerrado(reloj(uno.e, 21), uno.l).listo).toBe(a(11, 30));
    const dos = cargado(uno.e, { duracion: 60 });
    const tarde = reloj(dos.e, 11); // el cierre visto desde las 11
    expect(cerrado(tarde, dos.l)).toMatchObject({ empezo: a(11, 15), listo: a(12, 15) });
    const sin = cargado(base());
    expect(cerrado(reloj(sin.e, 21), sin.l).listo).toBe(a(10, 30));
  });
  it("el cierre nunca pasa de las 21", () => {
    const { e, l } = cargado(reloj(base(), 20), { duracion: 180 });
    expect(cerrado(reloj(e, 21), l).listo).toBe(a(21));
  });
});

describe("S6: cambiar el servicio y Detailing", () => {
  it("otro servicio saca la duración y deja la hora de retiro; solo otro adicional, no", () => {
    const { e, l } = cargado(base(), { duracion: 180, salida: "13:00" });
    const otro = cambiarServicio(e, l.id, "premium", []);
    if (!otro.ok) throw new Error();
    expect(otro.estado.lavados[0]).not.toHaveProperty("duracion");
    expect(otro.estado.lavados[0].salida).toBe(a(13));
    expect(listo(otro.estado, l)).toBe("11:05");
    const extra = cambiarServicio(e, l.id, "tradicional", ["motor"]);
    expect(extra.ok && extra.estado.lavados[0].duracion).toBe(180);
  });
  it("Detailing no la muestra ni la manda", () => {
    const { arbol } = carga(base(), (b) => b.setServicio(SERVICIO_DETAILING));
    expect(campo(arbol, CampoDuracion)).toBeUndefined();
    const { datos: d } = carga(base(), completar, persona, elegir("1 h"), (b) => b.setServicio(SERVICIO_DETAILING), enviar);
    expect(d).toMatchObject({ servicio: SERVICIO_DETAILING, salida: "" });
    expect(d).not.toHaveProperty("duracion");
  });
  it("Detailing no la acepta", () => {
    for (const d of [datos({ servicio: SERVICIO_DETAILING, duracion: 60 }), datos({ detailing: true, duracion: 60 })]) {
      expect(admitir(base(), pedir("cargarAuto", d))).toBe(ERROR_DURACION_DETAILING);
      expect(cargado(base(), d).l).not.toHaveProperty("duracion");
    }
  });
});

describe("S7: qué se acepta", () => {
  it.each([1, 90, 720])("%i entra", (duracion) => {
    expect(admitir(base(), pedir("cargarAuto", datos({ duracion })))).toBeNull();
  });
  it.each([0, -5, 1.5, 721])("%d no entra, lo dice y no cambia nada", (duracion) => {
    const e = base();
    const copia = structuredClone(e);
    const p = pedir("cargarAuto", datos({ duracion }));
    expect(ERROR_DURACION).toBe("La duración va en minutos enteros, de 1 a 720.");
    expect(admitir(e, p)).toBe(ERROR_DURACION);
    expect(probar(e, p)).toEqual({ ok: false, errores: { lavado: ERROR_DURACION } });
    expect(e).toEqual(copia);
  });
  it("la forma: un número, opcional", () => {
    expect(formaValida("cargarAuto", datos({ duracion: 90 }))).toBe(true);
    expect(formaValida("cargarAuto", datos())).toBe(true);
    for (const duracion of ["90", null, NaN]) expect(formaValida("cargarAuto", { ...datos(), duracion })).toBe(false);
  });
  it("el reductor no mira el rango", () => {
    const e = base();
    expect(intentar(e, { id: "c1", tipo: "cargarAuto", datos: datos({ duracion: 900 }), hora: e.ahora, local: 1 } as Comando).ok).toBe(true);
  });
});

it("lo guardado antes se rearma igual: instantánea y comandos sin duración", async () => {
  const antes = cargado(base(1));
  const id = "44444444-4444-4444-8444-444444444444";
  const viejo = datos({ salida: undefined });
  const cmds = [
    { id, tipo: "cargarAuto", datos: viejo },
    { id: "55555555-5555-4555-8555-555555555555", tipo: "cambiarServicio", datos: { lavadoId: id, servicio: "premium", extras: [] } },
  ].map((c, i) => ({ ...c, seq: i + 1, hora: new Date(a(10, 5 + i)), local: 1, usuarioId: "u1" }));
  const { estado } = await cargarEstado({ ultimaInstantanea: async () => ({ seq: 0, estado: structuredClone(antes.e) }), aceptadasDesde: async () => cmds } as never);
  expect(estado.fallidas).toBeUndefined();
  expect(estado.lavados[0]).toEqual(antes.l);
  expect(estado.lavados[1]).toEqual({
    id, clienteId: `${id}:cliente`, patente: viejo.patente, local: 1, servicio: "premium", extras: [], importe: 58000,
    entro: a(10, 5), esperando: true, listo: null, cobro: null,
  });
  expect([listo(estado, antes.l), listo(estado, estado.lavados[1])]).toEqual(["10:45", "11:35"]);
});

describe("el color de una hora que calculó la app", () => {
  const color = (e: Estado, l: Lavado) => horaDeSalida(e, e.lavados.find((x) => x.id === l.id) as Lavado)?.semaforo;
  it("blanco mientras venga bien, rojo si se atrasa; la puesta a mano con poco margen, amarillo", () => {
    const { e, l } = cargado(base(), { duracion: 90, salida: "11:30", horaCalculada: true });
    expect([color(e, l), color(reloj(e, 11), l), color(reloj(e, 11, 20), l)]).toEqual(["sale", "sale", "noLlega"]);
    const mano = cargado(base(), { duracion: 90, salida: "11:30" });
    expect(color(mano.e, mano.l)).toBe("justo");
    expect(mano.l).not.toHaveProperty("horaCalculada");
  });
  it.each<[string, true | undefined, Paso[]]>([
    ["duración", true, [elegir("1 h 30")]],
    ["«Puede estar» sin duración", true, [enHora("Puede estar 10:45")]],
    ["«Espera en el local»", true, [enHora("Espera en el local")]],
    ["duración y después a mano", undefined, [elegir("1 h 30"), escribirHora("11:35")]],
    ["«Puede estar» y después a mano", undefined, [enHora("Puede estar 10:45"), escribirHora("10:50")]],
    ["hora rápida", undefined, [enHora("11:00")]],
  ])("se manda si la calculó la app: %s", (_, esperada, pasos) => {
    expect(carga(base(), completar, persona, ...pasos, enviar).datos?.horaCalculada).toBe(esperada);
  });
  it("con otro servicio deja de valer: esa hora era para el otro trabajo", () => {
    const { e, l } = cargado(base(), { duracion: 90, salida: "11:30", horaCalculada: true });
    const r = cambiarServicio(e, l.id, "premium", []);
    if (!r.ok) throw new Error("no cambió");
    expect(r.estado.lavados[0]).not.toHaveProperty("horaCalculada");
  });
});
