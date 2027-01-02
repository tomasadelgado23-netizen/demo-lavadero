// QA 31/12 (odd/tasks/qa-3112.md, S3): el aviso de lo que no se guardó queda hasta «Entendido» y no deja actualizar.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AvisoSinGuardar } from "@/components/BarraNovedad";
import { useAvisos } from "@/components/usarAvisos";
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
  return { novedad: avisos.novedad, sinGuardar: avisos.sinGuardarDe(1) };
}

describe("queda a la vista hasta «Entendido»", () => {
  const cae = (a: Avisos) => a.rechazar([rechazo("g1", "Hielo")], e, 1);
  it("no lo saca otra confirmación ni ir a otra sección: se ven las dos", () => {
    const a = pasar(cae, (x) => x.setNovedad(null), (x) => x.setNovedad({ texto: "AB123CD cargado." }));
    expect(a.sinGuardar).toBe("No se guardó 1 cambio. Gasto Hielo, $5.000 en efectivo. No va.");
    expect(a.novedad?.texto).toBe("AB123CD cargado.");
  });
  it("otro rechazo se suma; «Entendido» los saca y deja la confirmación", () => {
    const dos = (x: Avisos) => x.rechazar([rechazo("g2", "Trapos")], e, 1);
    expect(pasar(cae, dos).sinGuardar).toBe("No se guardaron 2 cambios. Gasto Hielo, $5.000 en efectivo. Gasto Trapos, $5.000 en efectivo. No va.");
    const a = pasar(cae, dos, (x) => x.setNovedad({ texto: "Listo." }), (x) => x.entendido());
    expect([a.sinGuardar, a.novedad?.texto]).toEqual([null, "Listo."]);
    expect(pasar(cae, (x) => x.entendido(), dos).sinGuardar).toContain("No se guardó 1 cambio. Gasto Trapos");
  });
  it("lo que frena el equipo también queda, y repetir el toque no lo cuenta dos veces", () => {
    const vetar = (id: string) => (x: Avisos) => x.vetar(rechazo(id, "Hielo"), e, 1);
    expect(pasar(vetar("g1"), vetar("g2")).sinGuardar).toContain("No se guardó 1 cambio.");
  });
  it("el que entra con otro rol no lo ve", () => {
    let avisos!: Avisos;
    usar(() => void (avisos = useAvisos()) as never, {}, () => avisos.rechazar([rechazo("g1", "Hielo")], e, "dueno"));
    expect(avisos.sinGuardarDe("dueno")).toContain("Gasto Hielo");
    for (const rol of [1, 2, null] as const) expect(avisos.sinGuardarDe(rol)).toBeNull();
  });
  it("la barra lo dice y trae «Entendido»", () => {
    const entendido = vi.fn();
    tocar(usar(AvisoSinGuardar, { texto: "No se guardó 1 cambio.", entendido }), "Entendido", 1e9);
    expect(entendido).toHaveBeenCalledTimes(1);
    expect(renderToStaticMarkup(createElement(AvisoSinGuardar, { texto: "No se guardó 1 cambio.", entendido }))).toContain("No se guardó 1 cambio.");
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
