import { describe, expect, it } from "vitest";
import { ESPERA_BOTON_MS, QUIETA_MS, decidir, queLaFrena, textoDelFreno, type Situacion } from "./decidir";

/** Hay versión nueva y nada la frena: cada prueba cambia una sola cosa. */
const LISTA: Situacion = {
  propia: "aaa", servidor: "bbb", adentro: true, enLinea: true, sinMandar: false, ocupada: "libre", autoAMedias: false,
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
