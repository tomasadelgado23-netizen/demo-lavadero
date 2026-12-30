import { describe, expect, it, vi } from "vitest";
import { entornoDe } from "@/components/usarActualizacion";
import { ESPERA_BOTON_MS, QUIETA_MS, decidir, queLaFrena, textoDelFreno, type Situacion } from "./decidir";

/** Hay versión nueva y nada la frena: cada prueba cambia una sola cosa. */
const LISTA: Situacion = {
  propia: "aaa", servidor: "bbb", adentro: true, enLinea: true, sinMandar: false, trabados: false, ocupada: "libre", autoAMedias: false,
  quietaMs: QUIETA_MS, esperaMs: 0, yaRecargo: false,
};
const con = (cambio: Partial<Situacion>) => decidir({ ...LISTA, ...cambio });

describe("S2: se recarga sola solo si se cumple todo", () => {
  it("con versión nueva, libre y un minuto quieta, recarga", () => {
    expect(QUIETA_MS).toBe(60_000);
    expect(decidir(LISTA)).toBe("recargar");
  });

  it.each<[string, Partial<Situacion>]>([
    ["sin internet", { enLinea: false }],
    ["con cambios sin mandar o en camino", { sinMandar: true }],
    ["con algo a medias", { ocupada: "aMedias" }],
    ["con un menú abierto o imprimiendo", { ocupada: "mirando" }],
    ["si la tocaron hace menos de un minuto", { quietaMs: QUIETA_MS - 1 }],
    ["si ya se recargó por esa versión (S5)", { yaRecargo: true }],
  ])("%s espera; a los 10 minutos muestra el botón y nunca recarga sola", (_, cambio) => {
    expect(ESPERA_BOTON_MS).toBe(600_000);
    expect(con(cambio)).toBe("esperar");
    expect(con({ ...cambio, esperaMs: ESPERA_BOTON_MS - 1 })).toBe("esperar");
    expect(con({ ...cambio, esperaMs: ESPERA_BOTON_MS })).toBe("boton");
    expect(con({ ...cambio, esperaMs: ESPERA_BOTON_MS * 100 })).toBe("boton");
  });

  it("aunque ya muestre el botón, si queda libre se recarga sola", () => {
    expect(con({ esperaMs: ESPERA_BOTON_MS })).toBe("recargar");
  });
});

describe("S1 y S8: cuándo no hace nada", () => {
  it.each<[string, Partial<Situacion>]>([
    ["la misma versión", { servidor: "aaa" }],
    ["la app no sabe su versión", { propia: undefined }],
    ["la app tiene la versión vacía", { propia: "" }],
    ["el servidor no dice la suya", { servidor: null }],
    ["en «Entrar» o cargando", { adentro: false }],
  ])("%s", (_, cambio) => {
    expect(con(cambio)).toBe("nada");
    expect(con({ ...cambio, esperaMs: ESPERA_BOTON_MS })).toBe("nada");
  });
});

describe("S4: qué frena al botón", () => {
  const frena = (cambio: Partial<Situacion>) => queLaFrena({ ...LISTA, esperaMs: ESPERA_BOTON_MS, ...cambio });
  it("nada: recién tocada, con un menú abierto o si ya se recargó sola", () => {
    for (const c of [{ quietaMs: 0 }, { ocupada: "mirando" }, { yaRecargo: true }] as const) expect(frena(c)).toBeNull();
  });
  it("lo que se perdería, en una frase corta", () => {
    const texto = (c: Partial<Situacion>) => textoDelFreno(frena(c));
    expect(texto({ enLinea: false, sinMandar: true })).toBe("Hace falta internet para actualizar.");
    expect(texto({ sinMandar: true })).toBe("Esperá a que se guarden los cambios.");
    expect(texto({ ocupada: "aMedias" })).toBe("Primero terminá lo que quedó a medias.");
    expect(texto({ ocupada: "aMedias", autoAMedias: true })).toBe("Primero terminá el auto que quedó a medio cargar.");
    expect(texto({})).toBeNull();
  });
});

describe("lo olvidado y lo trabado no la frenan para siempre", () => {
  const caso = (c: Partial<Situacion>): Situacion => ({
    propia: "aaa", servidor: "bbb", adentro: true, enLinea: true, sinMandar: false, trabados: false, ocupada: "libre", autoAMedias: false,
    quietaMs: 60_000, esperaMs: 0, yaRecargo: false, ...c,
  });
  it("un menú o una promo elegida esperan 10 minutos sin que nadie toque; lo que hay que leer o se perdería, siempre", () => {
    expect(decidir(caso({ ocupada: "abierta", quietaMs: 599_999 }))).toBe("esperar");
    expect(decidir(caso({ ocupada: "abierta", quietaMs: 600_000 }))).toBe("recargar");
    for (const ocupada of ["mirando", "aMedias"] as const) expect(decidir(caso({ ocupada, quietaMs: 86_400_000 }))).toBe("esperar");
  });
  it("con cambios que el servidor no acepta, sola no recarga, pero «Actualizar» sí deja: están en el equipo", () => {
    expect(queLaFrena(caso({ sinMandar: true }))).toBe("sinMandar");
    expect(queLaFrena(caso({ sinMandar: true, trabados: true }))).toBeNull();
    expect(decidir(caso({ sinMandar: true, trabados: true }))).toBe("esperar");
    expect(queLaFrena(caso({ sinMandar: true, trabados: true, ocupada: "aMedias" }))).toBe("aMedias");
  });
  it("de la sincronización: qué es estar adentro, en línea, sin mandar y trabado", () => {
    vi.stubGlobal("navigator", { onLine: true });
    const foto = { modo: "servidor" as const, conectado: true, guardando: false, pendientes: 0, trabados: 0, sinGuardarEnEquipo: false };
    expect(entornoDe(foto)).toMatchObject({ adentro: true, enLinea: true, sinMandar: false, trabados: false });
    expect(entornoDe({ ...foto, modo: "entrar" }).adentro).toBe(false);
    expect(entornoDe({ ...foto, conectado: false }).enLinea).toBe(false);
    expect(entornoDe({ ...foto, guardando: true }).sinMandar).toBe(true);
    expect(entornoDe({ ...foto, pendientes: 1 })).toMatchObject({ sinMandar: true, trabados: false });
    expect(entornoDe({ ...foto, pendientes: 1, trabados: 1 }).trabados).toBe(true);
    // Si no quedaron guardados en el equipo, recargar los perdería.
    expect(entornoDe({ ...foto, pendientes: 1, trabados: 1, sinGuardarEnEquipo: true }).trabados).toBe(false);
    vi.unstubAllGlobals();
  });
});
