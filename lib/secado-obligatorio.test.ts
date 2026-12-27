// Reunión en Alvear: «ACÁ SÍ O SÍ debe decir A secado — es obligatorio secar los autos».
// Un auto del lavado se termina solo desde Secado; el detailing sigue terminándose directo.
// La regla vale para lo NUEVO (el equipo antes de encolar y el servidor al aceptar): lo ya aceptado se reaplica igual.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TarjetaDelAuto } from "@/components/TarjetaDelAuto";
import { crearBaseDePrueba, crearUsuarioDePrueba, type BaseDePrueba } from "@/test/base-de-prueba";
import { cargarAuto, cerrarDia, marcarListo, pasarASecado, type DatosAuto } from "./acciones";
import { etapaAnterior, volverEtapa } from "./acciones/anular";
import { cambiarServicio } from "./acciones/cambiar-servicio";
import { admitir, intentar, pedir, probar, type Comando } from "./comandos";
import { SERVICIO_DETAILING } from "./detailing";
import { estadoDe } from "./lugares";
import { vacio } from "./pruebas/locales";
import { accesoA } from "./servidor/acceso";
import { cargarEstado, procesarComandos } from "./servidor/comandos";
import type { Estado, Lavado } from "./tipos";

const PRIMERO_SECADO = "Primero pasalo a secado.";
let k = 0;
function cargado(e: Estado, cambio: Partial<DatosAuto> = {}) {
  const i = k++;
  const r = cargarAuto(e, { patente: `AE${100 + i}SO`, telefono: `35155542${String(i % 100).padStart(2, "0")}`, servicio: "tradicional", local: 1, nombre: `C ${i}`, ...cambio });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, l: r.estado.lavados.at(-1) as Lavado };
}
const listo = (l: Lavado, avisar = false): Comando => ({ id: `l-${l.id}-${avisar}`, tipo: "marcarListo", datos: { lavadoId: l.id, avisar }, hora: 0, local: l.local });
const de = (e: Estado, id: string) => e.lavados.find((l) => l.id === id)!;
const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("secar es obligatorio", () => {
  it("en el equipo, un Listo nuevo de un auto en Lavando no se encola: lo dice", () => {
    const { e, l } = cargado(vacio());
    const pedido = pedir("marcarListo", { lavadoId: l.id, avisar: false });
    expect(admitir(e, pedido)).toBe(PRIMERO_SECADO);
    expect(probar(e, pedido)).toEqual({ ok: false, errores: { lavado: PRIMERO_SECADO } });
    expect(admitir(pasarASecado(e, l.id), pedido)).toBeNull();
  });

  it("lo ya aceptado (un Listo desde Lavando de antes) se reaplica igual: el reductor no lo frena", () => {
    const { e, l } = cargado(vacio());
    const r = intentar(e, { ...listo(l), hora: e.ahora });
    expect(r.ok).toBe(true);
    if (r.ok) expect(estadoDe(de(r.estado, l.id))).toBe("listo");
    expect(estadoDe(de(marcarListo(e, l.id, false), l.id))).toBe("listo");
  });

  it("desde Secado se termina, con aviso o sin aviso", () => {
    const { e, l } = cargado(vacio());
    const secando = pasarASecado(e, l.id);
    for (const avisar of [true, false]) {
      const r = intentar(secando, { ...listo(l, avisar), hora: secando.ahora });
      expect(r.ok).toBe(true);
      if (r.ok) expect(estadoDe(de(r.estado, l.id))).toBe("listo");
    }
  });

  it("el detailing se termina directo, sin secado", () => {
    const { e, l } = cargado(vacio(), { servicio: SERVICIO_DETAILING });
    const r = intentar(e, { ...listo(l), hora: e.ahora });
    expect(r.ok).toBe(true);
    if (r.ok) expect(de(r.estado, l.id).secado).toBeUndefined();
  });

  it("listo vuelve a Secado; un listo viejo sin secado (de antes) vuelve a Lavando", () => {
    const { e, l } = cargado(vacio());
    const terminado = marcarListo(pasarASecado(e, l.id), l.id, false);
    expect(etapaAnterior(de(terminado, l.id))).toBe("Secado");
    const r = volverEtapa(terminado, l.id);
    expect(r.ok && estadoDe(de(r.estado, l.id))).toBe("secado");
    const viejo: Lavado = { ...de(e, l.id), listo: e.ahora };
    expect(etapaAnterior(viejo)).toBe("Lavando");
  });

  it("de Detailing al lavado queda en Lavando (o Esperando), no listo: después tiene que pasar por secado", () => {
    const { e, l } = cargado(vacio(), { servicio: SERVICIO_DETAILING });
    const r = cambiarServicio(e, l.id, "tradicional", []);
    if (!r.ok) throw new Error("no cambió");
    expect(estadoDe(de(r.estado, l.id))).toBe("lavando");
    expect(admitir(r.estado, listo(l))).toBe(PRIMERO_SECADO);
  });

  it("el cierre de las 21 termina igual los que quedaron en Lavando y en Secado", () => {
    const uno = cargado(vacio());
    const dos = cargado(uno.e);
    const cerrado = cerrarDia(pasarASecado(dos.e, dos.l.id), false);
    expect(estadoDe(de(cerrado, uno.l.id))).toBe("listo");
    expect(estadoDe(de(cerrado, dos.l.id))).toBe("listo");
  });
});

describe("la tarjeta del auto", () => {
  const tarjeta = (e: Estado, l: Lavado) => texto(renderToStaticMarkup(createElement(TarjetaDelAuto, { lavado: de(e, l.id), estado: e, hacer: () => {}, abrir: () => {} })));

  it("en Lavando muestra solo «A secado»", () => {
    const { e, l } = cargado(vacio());
    const t = tarjeta(e, l);
    expect(t).toContain("A secado");
    expect(t).not.toContain(" Listo ");
  });

  it("en Lavando con el secado lleno, «Secado lleno» y nada de Listo", () => {
    let e = vacio();
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) {
      const c = cargado(e);
      e = c.e;
      ids.push(c.l.id);
    }
    e = { ...e, locales: { ...e.locales, 1: { ...e.locales[1], cupos: { secado: 1, detailing: 1 } } } };
    e = pasarASecado(e, ids[0]);
    const t = tarjeta(e, de(e, ids[1]));
    expect(t).toContain("Secado lleno");
    expect(t).not.toContain(" Listo ");
  });

  it("en Secado muestra «Listo»", () => {
    const { e, l } = cargado(vacio());
    const s = pasarASecado(e, l.id);
    const t = tarjeta(s, de(s, l.id));
    expect(t).toContain(" Listo ");
    expect(t).not.toContain("A secado");
  });
});

describe("en el servidor (PGlite), al aceptar", () => {
  let base: BaseDePrueba;
  let n = 0;
  const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
  const HORA = Date.UTC(2026, 11, 10, 12);
  /** El reloj del servidor a las 13 de Córdoba de ese día: no depende de la fecha de la máquina. */
  const SERVIDOR = new Date(HORA + 4 * 60 * 60_000);
  beforeAll(async () => {
    base = await crearBaseDePrueba();
  });
  afterAll(async () => {
    await base.cerrar();
  });

  it("un Listo nuevo desde Lavando queda rechazado con «Primero pasalo a secado.» y el estado no cambia", async () => {
    const id = await crearUsuarioDePrueba(base.db, "enc@secado.test", { rol: "encargado", local: 1 });
    const ctx = (await accesoA(base.db).contextoDe({ user: { id } }))!;
    const carga = { id: uuid(), tipo: "cargarAuto", datos: { patente: "AB123CD", telefono: "3515551234", servicio: "tradicional", local: 1, nombre: "Rita", salida: "18:00" }, hora: HORA };
    await procesarComandos(base.db, ctx, [carga], SERVIDOR);
    const antes = (await cargarEstado(accesoA(base.db))).estado;
    const nuevo = { id: uuid(), tipo: "marcarListo", datos: { lavadoId: carga.id, avisar: false }, hora: HORA + 60_000 };
    const [r] = await procesarComandos(base.db, ctx, [nuevo], SERVIDOR);
    expect(r).toMatchObject({ id: nuevo.id, aceptada: false, motivo: PRIMERO_SECADO });
    const despues = await cargarEstado(accesoA(base.db));
    expect(despues.estado.lavados).toEqual(antes.lavados);
    expect(despues.estado.fallidas).toBeUndefined();
    // Reenviarlo da lo mismo (quedó guardado como rechazado).
    expect((await procesarComandos(base.db, ctx, [nuevo], SERVIDOR))[0]).toEqual(r);
  });
});
