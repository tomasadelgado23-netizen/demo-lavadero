import { describe, expect, it } from "vitest";
import { esRolConocido, localesDe, localQueVe, nombreRol, puedeCambiarLocal, puedeEditarUsuario, puedeVer, rolesQueDa, seccionesDelMenu, vistaQueVe, type Seccion } from "./acceso";

const TODAS: Seccion[] = ["mostrador", "detailing", "avisos", "clientes", "caja", "finanzas", "ajustes"];

describe("qué ve cada rol", () => {
  it("el dueño ve todas las secciones y los dos locales", () => {
    for (const s of TODAS) expect(puedeVer("dueno", s)).toBe(true);
    expect(localesDe("dueno")).toEqual([1, 2]);
    expect(localQueVe("dueno", 2)).toBe(2);
    expect(localQueVe("dueno", null)).toBeNull();
  });

  it("el encargado no ve Finanzas ni Ajustes", () => {
    for (const rol of [1, 2] as const) {
      expect(puedeVer(rol, "finanzas")).toBe(false);
      expect(puedeVer(rol, "ajustes")).toBe(false);
      for (const s of ["mostrador", "detailing", "avisos", "clientes", "caja"] as const) expect(puedeVer(rol, s)).toBe(true);
    }
  });

  it("el encargado solo ve su local, aunque haya otro elegido", () => {
    expect(localesDe(1)).toEqual([1]);
    expect(localesDe(2)).toEqual([2]);
    expect(localQueVe(1, 2)).toBe(1);
    expect(localQueVe(2, 1)).toBe(2);
    expect(localQueVe(2, null)).toBe(2);
  });
});

// Lo que la app, Lateral y BarrasMovil muestran sale de estas funciones: no deciden nada por su cuenta.
describe("S10: lo que la pantalla muestra a cada rol", () => {
  it("el encargado que queda en Finanzas o Ajustes vuelve a Inicio; el dueño se queda", () => {
    for (const rol of [1, 2] as const) {
      expect(vistaQueVe(rol, "finanzas")).toBe("mostrador");
      expect(vistaQueVe(rol, "ajustes")).toBe("mostrador");
      for (const s of ["mostrador", "detailing", "avisos", "clientes", "caja"] as const) expect(vistaQueVe(rol, s)).toBe(s);
    }
    for (const s of TODAS) expect(vistaQueVe("dueno", s)).toBe(s);
  });

  it("el menú del encargado no tiene Finanzas, Ajustes ni Cambiar de local", () => {
    for (const rol of [1, 2] as const) {
      expect(seccionesDelMenu(rol)).toEqual(["mostrador", "detailing", "avisos", "clientes", "caja"]);
      expect(puedeCambiarLocal(rol)).toBe(false);
    }
  });

  it("el menú del dueño tiene todo y puede cambiar de local", () => {
    expect(seccionesDelMenu("dueno")).toEqual(TODAS);
    expect(puedeCambiarLocal("dueno")).toBe(true);
  });
});

describe("el desarrollador", () => {
  it("ve lo mismo que el dueño, con su propio nombre de rol", () => {
    for (const s of TODAS) expect(vistaQueVe("desarrollador", s)).toBe(s);
    expect(seccionesDelMenu("desarrollador")).toEqual(seccionesDelMenu("dueno"));
    expect(localesDe("desarrollador")).toEqual([1, 2]);
    expect(puedeCambiarLocal("desarrollador")).toBe(true);
    expect(localQueVe("desarrollador", 2)).toBe(2);
    expect(localQueVe("desarrollador", null)).toBeNull();
    expect(nombreRol("desarrollador", { locales: {} as never })).toBe("Desarrollador");
  });

  it("el rol lo da solo otro desarrollador, y el dueño no lo edita", () => {
    expect(rolesQueDa("desarrollador")).toEqual([1, 2, "dueno", "desarrollador"]);
    expect(rolesQueDa("dueno")).toEqual([1, 2, "dueno"]);
    expect(rolesQueDa(1)).toEqual([]);
    expect(puedeEditarUsuario("dueno", "desarrollador")).toBe(false);
    expect(puedeEditarUsuario("dueno", "dueno")).toBe(true);
    expect(puedeEditarUsuario("dueno", 1)).toBe(true);
    expect(puedeEditarUsuario("desarrollador", "desarrollador")).toBe(true);
    expect(puedeEditarUsuario(1, 2)).toBe(false);
  });
});

// Una pestaña de ayer recibió «desarrollador», que no conocía, y se trabó toda la pantalla.
describe("S7: un rol que la app no conoce", () => {
  const e = { locales: { 1: {}, 2: {} } as never };
  it.each(["supervisor", 3, null, undefined, "toString", "1"])("%s: «Otro rol», y no da nada", (raro) => {
    const rol = raro as never;
    expect(esRolConocido(raro)).toBe(false);
    expect(nombreRol(rol, e)).toBe("Otro rol");
    for (const s of TODAS) {
      expect(puedeVer(rol, s)).toBe(false);
      expect(vistaQueVe(rol, s)).toBe("mostrador");
    }
    expect(seccionesDelMenu(rol)).toEqual([]);
    expect(localesDe(rol)).toEqual([]);
    expect(localQueVe(rol, 1)).toBeNull();
    expect(puedeCambiarLocal(rol)).toBe(false);
    expect(rolesQueDa(rol)).toEqual([]);
    expect(puedeEditarUsuario(rol, 1)).toBe(false);
    // Al guardar, el formulario lo bajaría a un rol conocido sin que nadie lo pida.
    expect(puedeEditarUsuario("dueno", rol)).toBe(false);
    expect(puedeEditarUsuario("desarrollador", rol)).toBe(false);
  });
  it("los de siempre se conocen", () => {
    for (const rol of [1, 2, "dueno", "desarrollador"]) expect(esRolConocido(rol)).toBe(true);
  });
});
