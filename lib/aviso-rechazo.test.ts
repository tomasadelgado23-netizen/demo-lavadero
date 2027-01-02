// QA 31/12 (odd/tasks/qa-3112.md, S3): el aviso de lo que no se guardó queda hasta «Entendido» y no deja actualizar.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AvisoSinGuardar } from "@/components/BarraNovedad";
import { guardarSinLeer, leerSinLeer, useAvisos } from "@/components/usarAvisos";
import { ESPERA_BOTON_MS, QUIETA_MS } from "./actualizacion/decidir";
import { crearOcupaciones } from "./actualizacion/ocupado";
import { crearIntentos, crearVigia } from "./actualizacion/vigia";
import type { Comando } from "./comandos";
import { vacio } from "./pruebas/locales";
import { tocar, usar } from "./pruebas/tocar";

type Avisos = ReturnType<typeof useAvisos>;
const e = vacio();
const gasto = (id: string, concepto: string): Comando => ({ id, tipo: "cargarGasto", datos: { local: 1, concepto, monto: "5.000", medio: "efectivo", categoria: "otro" }, hora: e.ahora, local: 1 });
const rechazo = (id: string, concepto: string) => ({ comando: gasto(id, concepto), motivo: "No va." });
function pasar(...pasos: ((a: Avisos) => void)[]) {
  let avisos!: Avisos;
  usar(() => void (avisos = useAvisos()) as never, {}, ...pasos.map((p) => () => p(avisos)));
  return { novedad: avisos.novedad, sinGuardar: avisos.sinGuardarDe(1)[0] ?? null, faltan: avisos.sinGuardarDe(1).length - 1 };
}

describe("queda a la vista hasta «Entendido»", () => {
  const cae = (a: Avisos) => a.rechazar([rechazo("g1", "Hielo")], e, 1);
  it("no lo saca otra confirmación ni ir a otra sección: se ven las dos", () => {
    const a = pasar(cae, (x) => x.setNovedad(null), (x) => x.setNovedad({ texto: "AB123CD cargado." }));
    expect(a.sinGuardar).toBe("No se guardó 1 cambio. Gasto Hielo, $5.000 en efectivo. No va.");
    expect(a.novedad?.texto).toBe("AB123CD cargado.");
  });
  it("cada tanda es su aviso, con su motivo: «Entendido» saca el primero y sigue el otro; la confirmación queda", () => {
    const dos = (x: Avisos) => x.rechazar([{ ...rechazo("g2", "Trapos"), motivo: "Otro motivo." }], e, 1);
    expect(pasar(cae, dos)).toMatchObject({ sinGuardar: "No se guardó 1 cambio. Gasto Hielo, $5.000 en efectivo. No va.", faltan: 1 });
    const a = pasar(cae, dos, (x) => x.setNovedad({ texto: "Listo." }), (x) => x.entendido(1));
    expect([a.sinGuardar, a.faltan, a.novedad?.texto]).toEqual(["No se guardó 1 cambio. Gasto Trapos, $5.000 en efectivo. Otro motivo.", 0, "Listo."]);
    expect(pasar(cae, dos, (x) => x.entendido(1), (x) => x.entendido(1)).sinGuardar).toBeNull();
  });
  it("lo que frena el equipo no se perdió: se dice como siempre y no tapa lo que falta leer", () => {
    const vetar = (x: Avisos) => x.vetar({ ...rechazo("g3", "Agua"), motivo: "Primero secar." }, e);
    const a = pasar(cae, vetar);
    expect(a.novedad?.texto).toContain("Primero secar.");
    expect(a.sinGuardar).toContain("Gasto Hielo");
    expect(pasar(vetar).sinGuardar).toBeNull();
  });
  it("el que entra con otro rol no lo ve, y un rechazo suyo no borra el del otro", () => {
    let avisos!: Avisos;
    usar(() => void (avisos = useAvisos()) as never, {}, () => avisos.rechazar([rechazo("g1", "Hielo")], e, "dueno"), () => avisos.rechazar([rechazo("g2", "Trapos")], e, 1), () => avisos.entendido(1));
    expect(avisos.sinGuardarDe("dueno")[0]).toContain("Gasto Hielo");
    for (const rol of [1, 2, null] as const) expect(avisos.sinGuardarDe(rol)).toEqual([]);
  });
  it("al salir se olvidan todos, los de cualquier rol", () => {
    let avisos!: Avisos;
    usar(() => void (avisos = useAvisos()) as never, {}, () => avisos.rechazar([rechazo("g1", "Hielo")], e, "dueno"), () => avisos.rechazar([rechazo("g2", "Trapos")], e, 1), () => avisos.olvidar());
    for (const rol of [1, "dueno"] as const) expect(avisos.sinGuardarDe(rol)).toEqual([]);
  });
  it("sin leer, vuelve al recargar la página; leído o sin lugar donde guardarlo, no", () => {
    const m = new Map<string, string>();
    const almacen = () => ({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
    const aviso = [{ rol: 1 as const, texto: "No se guardó 1 cambio." }];
    guardarSinLeer(aviso, almacen);
    expect(leerSinLeer(almacen)).toEqual(aviso);
    guardarSinLeer([], almacen);
    expect(m.size).toBe(0);
    m.set("lavadero:sin-leer", "{roto");
    expect(leerSinLeer(almacen)).toEqual([]);
    const negado = () => { throw new Error("SecurityError"); };
    expect(() => guardarSinLeer(aviso, negado)).not.toThrow();
    expect(leerSinLeer(negado)).toEqual([]);
  });
  it("la barra lo dice y trae «Entendido»", () => {
    const entendido = vi.fn();
    tocar(usar(AvisoSinGuardar, { textos: ["No se guardó 1 cambio."], entendido }), "Entendido", 1e9);
    expect(entendido).toHaveBeenCalledTimes(1);
    expect(renderToStaticMarkup(createElement(AvisoSinGuardar, { textos: ["No se guardó 1 cambio.", "Otro."], entendido }))).toMatch(/No se guardó 1 cambio\..*1 de 2/);
  });
  it("App lo muestra también al elegir local, donde «Actualizar» lo nombra", () => {
    const app = readFileSync("components/App.tsx", "utf8");
    expect(app.match(/\{sinLeer\}/g)).toHaveLength(3);
    expect(app).toMatch(/useOcupado\("rechazo", /);
  });
});

it("mientras está, no se recarga sola ni con «Actualizar», que dice por qué; un WhatsApp sin mandar sigue como antes", () => {
  let t = 0;
  const recargar = vi.fn();
  const ocupaciones = crearOcupaciones();
  const m = new Map<string, string>();
  const vigia = crearVigia({ propia: "aaa", ahora: () => t, ocupaciones, recargar, intentos: crearIntentos(() => ({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) })) });
  const entorno = { servidor: "bbb", adentro: true, enLinea: true, sinMandar: false, trabados: false };
  const soltar = ocupaciones.registrar("rechazo");
  ocupaciones.registrar("auto");
  vigia.mirar(entorno);
  t += ESPERA_BOTON_MS + QUIETA_MS;
  vigia.mirar(entorno);
  vigia.pedir(entorno);
  expect(recargar).not.toHaveBeenCalled();
  expect(vigia.foto()).toEqual({ boton: true, aviso: "Primero leé el aviso de abajo." });
  soltar();
  vigia.mirar(entorno);
  vigia.pedir(entorno);
  expect(vigia.foto().aviso).toBe("Primero terminá el auto que quedó a medio cargar.");
});
