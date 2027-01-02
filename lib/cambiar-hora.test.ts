// Cambiar la hora de retiro de un vehículo ya cargado (odd/tasks/cambiar-hora.md, S1 a S3).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CambiarHora } from "@/components/AccionesDelAuto";
import { CampoHoraSalida } from "@/components/DatosOpcionalesAuto";
import { DetalleDelAuto } from "@/components/DetalleDelAuto";
import { HojaDelAuto } from "@/components/HojaDelAuto";
import { cargarAuto, cobrar, marcarListo, pasarALavado, pasarASecado, type DatosAuto } from "./acciones";
import { anularLavado } from "./acciones/anular";
import { NO_CORRESPONDE, admitir, intentar, pedir, type Comando, type DatosDe } from "./comandos";
import { SERVICIO_DETAILING } from "./detailing";
import { ERROR_HORA_OBLIGATORIA, ERROR_HORA_PASADA, listoDe, puedeEstarAdentro } from "./estimacion";
import { DIA, MINUTO, hora, inicioDelDia } from "./formato";
import { esperandoEn } from "./lugares";
import { proyeccion } from "./proyeccion";
import { vacio } from "./pruebas/locales";
import { boton, buscarNodo, hayBoton, tocar, usar } from "./pruebas/tocar";
import { textoDeRechazos } from "./rechazos";
import { ERROR_SALIDA, porSalida } from "./salida";
import { formaValida } from "./servidor/forma";
import { DE_OTRO_LOCAL, autorizar } from "./servidor/permisos";
import { horaDeSalida } from "./tablero";
import type { Estado, Lavado } from "./tipos";

type Arbol = Parameters<typeof buscarNodo>[0];
const nada = () => {};
const aLas = (e: Estado, h: number, m = 0) => inicioDelDia(e.ahora) + (h * 60 + m) * MINUTO;
const reloj = (e: Estado, h: number, m = 0): Estado => ({ ...e, ahora: aLas(e, h, m) });
const base = () => reloj(vacio(), 10);
const bien = (r: { ok: true; estado: Estado } | { ok: false }): Estado => {
  if (!r.ok) throw new Error(JSON.stringify(r));
  return r.estado;
};
let k = 0;
function cargado(e: Estado, cambio: Partial<DatosAuto> = {}) {
  const i = k++;
  const r = cargarAuto(e, { patente: `AE${100 + i}CH`, telefono: `3514449${100 + i}`, servicio: "tradicional", local: 1, nombre: `Cliente ${i}`, salida: "18:00", colaManual: true, ...cambio });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, l: r.estado.lavados.at(-1) as Lavado };
}
const de = (e: Estado, l: Lavado) => e.lavados.find((x) => x.id === l.id)!;
const comando = (e: Estado, l: Lavado, cambio: Partial<DatosDe<"cambiarHora">>) =>
  ({ ...pedir("cambiarHora", { lavadoId: l.id, salida: "19:30", ...cambio }), id: "ch", hora: e.ahora, local: 1 }) as Comando;
const cambiar = (e: Estado, l: Lavado, cambio: Partial<DatosDe<"cambiarHora">> = {}) => intentar(e, comando(e, l, cambio));
const secando = (e: Estado, l: Lavado) => pasarASecado(pasarALavado(e, l.id), l.id);
const listo = (e: Estado, l: Lavado) => marcarListo(secando(e, l), l.id, false, "x");

describe("S2: el comando `cambiarHora`", () => {
  it.each<[string, (e: Estado, l: Lavado) => Estado]>([
    ["en espera", (e) => e],
    ["lavando", (e, l) => pasarALavado(e, l.id)],
    ["en secado", secando],
  ])("%s: cambia la hora y nada más del auto", (_, preparar) => {
    const { e, l } = cargado(base(), { extras: ["motor"], importe: 12345, notaVisita: "No tocar el baúl", duracion: 50 });
    const antes = preparar(e, l);
    const r = bien(cambiar(antes, l));
    expect(r).toEqual({ ...antes, lavados: [{ ...de(antes, l), salida: aLas(e, 19, 30) }] });
  });
  it.each<[string, () => { e: Estado; l: Lavado }]>([
    ["detailing", () => cargado(base(), { servicio: SERVICIO_DETAILING })],
    ["listo", () => { const { e, l } = cargado(base()); return { e: listo(e, l), l }; }],
    ["cobrado", () => { const { e, l } = cargado(base()); return { e: cobrar(listo(e, l), l.id, "efectivo"), l }; }],
    ["anulado", () => { const { e, l } = cargado(base()); return { e: bien(anularLavado(e, l.id)), l }; }],
    ["con la misma hora", () => { const { e, l } = cargado(base(), { salida: "19:30" }); return { e, l }; }],
  ])("%s: no corresponde", (_, armar) => {
    const { e, l } = armar();
    expect(cambiar(e, l)).toEqual({ ok: false, motivo: NO_CORRESPONDE });
  });
  it("sin hora o mal escrita no entra; una ya pasada sí: `admitir` no mira el reloj", () => {
    const { e, l } = cargado(base());
    for (const salida of ["", "  "]) expect(cambiar(e, l, { salida })).toEqual({ ok: false, motivo: ERROR_HORA_OBLIGATORIA });
    for (const salida of ["25:00", "a las 6"]) expect(cambiar(e, l, { salida })).toEqual({ ok: false, motivo: ERROR_SALIDA });
    expect(admitir(e, pedir("cambiarHora", { lavadoId: l.id, salida: "09:00" }))).toBeNull();
    expect(de(bien(cambiar(e, l, { salida: "09:00" })), l).salida).toBe(aLas(e, 9));
  });
  it("«Espera en el local» marca; una hora sola saca la marca", () => {
    const { e, l } = cargado(base());
    const espera = bien(cambiar(e, l, { salida: "11:00", esperaEnLocal: true }));
    expect(de(espera, l)).toEqual({ ...l, salida: aLas(e, 11), esperaEnLocal: true });
    expect(de(bien(cambiar(espera, l)), l)).toEqual({ ...l, salida: aLas(e, 19, 30) });
    // La misma hora, sin esperar más en el local, también es un cambio.
    expect(de(bien(cambiar(espera, l, { salida: "11:00" })), l)).not.toHaveProperty("esperaEnLocal");
  });
  it("la hora es de hoy, también para uno que quedó en espera de ayer", () => {
    const { e, l } = cargado(base());
    const hoy = { ...e, ahora: e.ahora + DIA };
    const r = bien(cambiar(hoy, l, { salida: "18:00" }));
    expect(de(r, l)).toEqual({ ...l, salida: aLas(hoy, 18) });
    expect(horaDeSalida(r, de(r, l))?.dia).toBeNull();
  });
  it("se reordena en la cola y en «Por hora», y se recalcula si llega", () => {
    const a = cargado(base(), { salida: "12:00" });
    const b = cargado(a.e, { salida: "13:00" });
    const orden = (e: Estado) => [esperandoEn(e, 1).map((l) => l.id), porSalida(e, 1).map((x) => x.lavado.id)];
    expect(orden(b.e)).toEqual(Array(2).fill([a.l.id, b.l.id]));
    const r = bien(cambiar(b.e, b.l, { salida: "10:30" }));
    expect(orden(r)).toEqual(Array(2).fill([b.l.id, a.l.id]));
    expect([horaDeSalida(b.e, b.l)?.semaforo, horaDeSalida(r, de(r, b.l))?.semaforo]).toEqual(["sale", "noLlega"]);
  });
  it("tiene su forma, es del encargado de ese local y se aplica igual sobre lo que él ve", () => {
    const { e, l } = cargado(cargado(base(), { local: 2 }).e);
    expect(formaValida("cambiarHora", { lavadoId: l.id, salida: "18:00" })).toBe(true);
    expect(formaValida("cambiarHora", { lavadoId: l.id, salida: "18:00", esperaEnLocal: true })).toBe(true);
    for (const mal of [{ salida: 18 }, { salida: undefined }, { esperaEnLocal: "sí" }, { importe: 1 }]) expect(formaValida("cambiarHora", { lavadoId: l.id, salida: "18:00", ...mal })).toBe(false);
    const c = comando(e, l, {});
    expect([autorizar("dueno", e, c), autorizar(1, e, c), autorizar(2, e, c)]).toEqual([null, null, DE_OTRO_LOCAL]);
    expect(bien(intentar(proyeccion(e, 1), c))).toEqual(proyeccion(bien(intentar(e, c)), 1));
  });
  it("si no se guarda, el aviso dice de qué es; también con la carga rechazada en el mismo envío", () => {
    const { e, l } = cargado(base());
    const c = { ...comando(e, l, {}), id: "c2" } as Comando;
    expect(textoDeRechazos([{ comando: c, motivo: "No va." }], e)).toBe(`No se guardó la hora de ${l.patente}: No va.`);
    const carga = { id: l.id, tipo: "cargarAuto", datos: { patente: "ab 123 cd" }, hora: e.ahora, local: 1 } as unknown as Comando;
    expect(textoDeRechazos([{ comando: carga, motivo: "No va." }, { comando: c, motivo: "No va." }], base())).toBe("No se guardaron 2 cambios (AB123CD y la hora de AB123CD): No va.");
  });
});

describe("la hora sugerida para uno que ya está adentro", () => {
  it("es lo que le falta a él más el margen, no la de uno nuevo al final de la fila", () => {
    const uno = { ...base(), locales: { ...base().locales, 1: { ...base().locales[1], lugares: 1 } } };
    const a = cargado(uno, { salida: "12:00" });
    const b = cargado(a.e, { salida: "13:00" });
    expect(hora(listoDe(b.e, a.l)!)).toBe("10:45");
    expect(hora(puedeEstarAdentro(b.e, a.l))).toBe("11:00");
    expect(hora(puedeEstarAdentro(b.e, b.l))).toBe("11:30");
    const seco = reloj(secando(a.e, a.l), 10, 7);
    expect(hora(puedeEstarAdentro(seco, de(seco, a.l)))).toBe("10:30");
  });
  it("nunca pasa de hoy", () => {
    const { e, l } = cargado(reloj(vacio(), 23, 30));
    expect(hora(puedeEstarAdentro(e, l))).toBe("23:59");
  });
});

describe("S1: «Cambiar hora» en la hoja del auto", () => {
  let t = 7e9;
  const toque = () => (t += 60_000);
  const campo = (x: Arbol) => buscarNodo(x, (n) => n.type === CampoHoraSalida).props as unknown as Parameters<typeof CampoHoraSalida>[0];
  const escribir = (valor: string) => (x: Arbol) => {
    campo(x).setEsperaEnLocal(false);
    campo(x).setSalida(valor);
  };
  const esperar = (x: Arbol) => campo(x).setEsperaEnLocal(!campo(x).esperaEnLocal);
  const guardar = (x: Arbol) => tocar(x, "Guardar hora", toque());
  const editar = (e: Estado, l: Lavado, ...pasos: ((x: Arbol) => void)[]) => {
    const hacer = vi.fn();
    const arbol = usar(CambiarHora, { lavado: de(e, l), estado: e, hacer, volver: nada }, ...pasos);
    return { arbol, hacer, campo: campo(arbol) };
  };
  const valor = (x: Arbol) => /type="time"[^>]*value="([^"]*)"/.exec(renderToStaticMarkup(x))?.[1];

  it("está en espera, lavando y secado; no en detailing ni listo, y abre su paso", () => {
    const { e, l } = cargado(base());
    const detalle = (estado: Estado, lavado = l, ir = vi.fn()) => usar(DetalleDelAuto, { lavado: de(estado, lavado), estado, hacer: nada, ir });
    for (const estado of [e, pasarALavado(e, l.id), secando(e, l)]) expect(hayBoton(detalle(estado), "Cambiar hora")).toBe(true);
    const det = cargado(base(), { servicio: SERVICIO_DETAILING });
    for (const x of [detalle(listo(e, l)), detalle(det.e, det.l)]) expect(hayBoton(x, "Cambiar hora")).toBe(false);
    const ir = vi.fn();
    tocar(detalle(e, l, ir), "Cambiar hora", 5);
    expect(ir.mock.calls).toEqual([[{ timeStamp: 5 }, l, "hora"]]);
  });
  it("la hoja muestra el mismo campo de la carga, con la hora que tiene", () => {
    const { e, l } = cargado(base(), { salida: "17:20" });
    const h = renderToStaticMarkup(createElement(HojaDelAuto, { estado: e, hacer: nada, vista: { lavado: l, paso: "hora" }, ir: nada, cerrar: nada }));
    expect(h).toMatch(/<h2[^>]*>Cambiar hora</);
    for (const x of ['value="17:20"', "Puede estar 11:00", ">12:00<", ">13:00<", ">Espera en el local<", ">Guardar hora<", ">Cancelar<"]) expect(h).toContain(x);
  });
  it("guarda la hora escrita y lo confirma; el doble toque no manda otro", () => {
    const { e, l } = cargado(base());
    const cuando = toque();
    const { hacer } = editar(e, l, escribir("18:30"), (x) => tocar(x, "Guardar hora", cuando), (x) => tocar(x, "Guardar hora", cuando + 150));
    expect(hacer.mock.calls).toEqual([[{ tipo: "cambiarHora", datos: { lavadoId: l.id, salida: "18:30" } }, { texto: `${l.patente}: ahora sale 18:30.` }]]);
  });
  it("«Espera en el local» deja la hora sugerida y la marca; escribir una la saca", () => {
    const { e, l } = cargado(base());
    const marcado = editar(e, l, esperar, guardar);
    expect(valor(marcado.arbol)).toBe("11:00");
    expect(marcado.hacer.mock.calls).toEqual([[{ tipo: "cambiarHora", datos: { lavadoId: l.id, salida: "11:00", esperaEnLocal: true } }, { texto: `${l.patente}: ahora sale 11:00.` }]]);
    const espera = bien(cambiar(e, l, { salida: "11:00", esperaEnLocal: true }));
    expect(editar(espera, l, escribir("18:00"), guardar).hacer.mock.calls[0][0].datos).toEqual({ lavadoId: l.id, salida: "18:00" });
  });
  it("uno que ya espera en el local abre con su hora, no con la sugerida de ahora; sacar y poner la marca la renueva", () => {
    const { e, l } = cargado(base(), { salida: "11:00", esperaEnLocal: true });
    const tarde = reloj(e, 10, 40);
    const abre = editar(tarde, l);
    expect([valor(abre.arbol), boton(abre.arbol, "Guardar hora").props.disabled]).toEqual(["11:00", true]);
    expect(editar(tarde, l, esperar, esperar, guardar).hacer.mock.calls[0][0].datos).toEqual({ lavadoId: l.id, salida: "11:40", esperaEnLocal: true });
  });
  it("sin hora, mal escrita o ya pasada: el error en el campo, que se va al corregir, y no manda nada", () => {
    const { e, l } = cargado(base());
    for (const [escrito, error] of [["", ERROR_HORA_OBLIGATORIA], ["25:00", ERROR_SALIDA], ["09:59", ERROR_HORA_PASADA]]) {
      expect(editar(e, l, escribir(escrito)).campo.error).toBeUndefined();
      const r = editar(e, l, escribir(escrito), guardar);
      expect(r.campo.error).toBe(error);
      expect(r.hacer).not.toHaveBeenCalled();
      expect(editar(e, l, escribir(escrito), guardar, (x) => campo(x).limpiarError?.()).campo.error).toBeUndefined();
    }
    // La de ahora vale.
    expect(editar(e, l, escribir("10:00"), guardar).hacer).toHaveBeenCalledTimes(1);
  });
  it("sin cambiar nada no manda nada, aunque su hora ya haya pasado", () => {
    const { e, l } = cargado(base(), { salida: "10:30" });
    for (const estado of [e, reloj(e, 10, 50)]) {
      const r = editar(estado, l, guardar);
      expect(boton(r.arbol, "Guardar hora").props.disabled).toBe(true);
      expect(r.hacer).not.toHaveBeenCalled();
    }
  });
  it("uno de ayer: la misma hora es un cambio, porque pasa a ser de hoy", () => {
    const { e, l } = cargado(base());
    const { hacer } = editar({ ...e, ahora: e.ahora + DIA }, l, guardar);
    expect(hacer.mock.calls[0][0].datos).toEqual({ lavadoId: l.id, salida: "18:00" });
  });
});
