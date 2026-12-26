// QA final, S3 y S4: un doble toque no pasa dos autos ni abre y cierra la pregunta de «Listo».
import { describe, expect, it, vi } from "vitest";
import { AutoAdentro } from "@/components/AutoAdentro";
import { AvisoSalida } from "@/components/FranjaSalidas";
import { TarjetaDetailing } from "@/components/TarjetaDetailing";
import { cargarAuto, pasarASecado } from "./acciones";
import { SERVICIO_DETAILING } from "./detailing";
import { vacio } from "./pruebas/locales";
import { buscarNodo, hayBoton, tocar, usar } from "./pruebas/tocar";
import { crearToques } from "./toques";
import type { Estado, Lavado } from "./tipos";

/** Cada prueba, un minuto después de la anterior: la pausa es de toda la pantalla. */
let reloj = 0;
const inicio = () => (reloj += 60_000);

function con(cantidad: number, cambio: object = {}) {
  let e: Estado = vacio();
  for (let i = 0; i < cantidad; i++) {
    const r = cargarAuto(e, { patente: `AB${100 + i}CD`, telefono: `351555000${i}`, servicio: "tradicional", local: 1, nombre: "Rita", salida: "00:10", ...cambio });
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    e = r.estado;
  }
  return e;
}
const panel = (arbol: Parameters<typeof buscarNodo>[0]) => buscarNodo(arbol, (n) => "sinAvisar" in n.props).props as Record<"avisar" | "sinAvisar", (ev: unknown) => void>;

describe("pausas contra el doble toque", () => {
  it("después de una acción, 700 ms sin tomar toques; después, sí", () => {
    const t = crearToques();
    expect(t.accion(0)).toBe(true);
    expect(t.accion(699)).toBe(false);
    expect(t.abrir(699)).toBe(false);
    // El toque ignorado no alarga la pausa.
    expect(t.accion(700)).toBe(true);
  });
  it("después de abrir o cerrar la pregunta, 400 ms", () => {
    const t = crearToques();
    expect(t.abrir(0)).toBe(true);
    expect(t.abrir(399)).toBe(false);
    expect(t.accion(399)).toBe(false);
    expect(t.abrir(400)).toBe(true);
  });
});

describe("«A secado» (S3)", () => {
  it("el segundo toque, que le cae a la tarjeta de abajo, no pasa ese auto ni dice nada", () => {
    const [a, b] = con(2).lavados;
    const hacer = vi.fn();
    const t = inicio();
    const toque = (lavado: Lavado, cuando: number) => usar(AutoAdentro, { lavado, estado: con(2), hacer }, (x) => tocar(x, "A secado", cuando));
    toque(a, t);
    toque(b, t + 150);
    expect(hacer).toHaveBeenCalledTimes(1);
    expect(hacer.mock.calls[0][0]).toEqual({ tipo: "pasarASecado", datos: { lavadoId: a.id } });
    toque(b, t + 800);
    expect(hacer).toHaveBeenCalledTimes(2);
  });
  it("lo mismo en el aviso de arriba, y entre el aviso y las tarjetas", () => {
    const estado = con(2);
    const hacer = vi.fn();
    const t = inicio();
    const aviso = (cuando: number) => usar(AvisoSalida, { estado, local: 1 as const, hacer, verTodas: () => {} }, (x) => tocar(x, "A secado", cuando));
    aviso(t);
    aviso(t + 150);
    usar(AutoAdentro, { lavado: estado.lavados[1], estado, hacer }, (x) => tocar(x, "A secado", t + 200));
    expect(hacer).toHaveBeenCalledTimes(1);
  });
});

describe("«Listo» (S3 y S4)", () => {
  const secando = () => {
    const e = con(2);
    return e.lavados.reduce((x, l) => pasarASecado(x, l.id), e);
  };
  it.each([
    ["Secado", AutoAdentro, secando],
    ["Detailing", TarjetaDetailing, () => con(1, { servicio: SERVICIO_DETAILING })],
  ] as const)("en %s, un doble toque deja la pregunta abierta; «Todavía no» después la cierra", (_n, Tarjeta, armar) => {
    const estado = armar();
    const t = inicio();
    const props = { lavado: estado.lavados[0], estado, hacer: () => {} };
    const doble = (x: Parameters<typeof tocar>[0]) => tocar(x, hayBoton(x, "Todavía no") ? "Todavía no" : "Listo", t + 150);
    expect(hayBoton(usar(Tarjeta, props, (x) => tocar(x, "Listo", t), doble), "Todavía no")).toBe(true);
    const cerrada = usar(Tarjeta, props, (x) => tocar(x, "Listo", t + 5000), (x) => tocar(x, "Todavía no", t + 5500));
    expect(hayBoton(cerrada, "Listo")).toBe(true);
  });
  it.each(["avisar", "sinAvisar"] as const)("después de «Listo» (%s), el toque de más no abre ni pasa el auto que sube", (cual) => {
    const estado = secando();
    const [a, b] = estado.lavados;
    const hacer = vi.fn();
    const t = inicio();
    usar(AutoAdentro, { lavado: a, estado, hacer }, (x) => tocar(x, "Listo", t), (x) => panel(x)[cual]({ timeStamp: t + 1000 }), (x) => panel(x)[cual]({ timeStamp: t + 1100 }));
    expect(hacer).toHaveBeenCalledTimes(1);
    expect(hacer.mock.calls[0][0]).toEqual({ tipo: "marcarListo", datos: { lavadoId: a.id, avisar: cual === "avisar" } });
    const deAbajo = usar(AutoAdentro, { lavado: b, estado, hacer }, (x) => tocar(x, "Listo", t + 1200));
    expect(hayBoton(deAbajo, "Listo")).toBe(true);
  });
});
