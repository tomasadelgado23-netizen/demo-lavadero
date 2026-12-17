import { describe, expect, it } from "vitest";
import {
  CLAVE_ACCESO,
  CLAVES_DEMO,
  clavesDe,
  editarClaves,
  entrar,
  escribirRol,
  leerRol,
  localesDe,
  localQueVe,
  novedadParaRol,
  pistaDeClaves,
  puedeCambiarLocal,
  puedeVer,
  rolGuardado,
  seccionesDelMenu,
  vistaQueVe,
  type Almacen,
  type Seccion,
} from "./acceso";
import { nuevo } from "./pruebas/abm-servicios";

const TODAS: Seccion[] = ["mostrador", "detailing", "avisos", "clientes", "caja", "finanzas", "ajustes"];

// Reunión 16/12, S10: clave para dueño o encargado; un local no ve lo del otro.
describe("entrar con la clave", () => {
  it("cada clave de la demo da su rol", () => {
    const e = nuevo();
    expect(entrar(e, "1234")).toEqual({ ok: true, rol: "dueno" });
    expect(entrar(e, "1111")).toEqual({ ok: true, rol: 1 });
    expect(entrar(e, "2222")).toEqual({ ok: true, rol: 2 });
  });

  it("sin claves guardadas valen las de la demo", () => {
    expect(clavesDe(nuevo())).toEqual({ dueno: "1234", 1: "1111", 2: "2222" });
    expect(CLAVES_DEMO).toEqual({ dueno: "1234", 1: "1111", 2: "2222" });
  });

  it("una clave equivocada no entra y dice «Clave incorrecta.»", () => {
    const e = nuevo();
    for (const mala of ["", "0000", "123", "12345", "abcd", " 1234x", "2221"]) {
      expect(entrar(e, mala)).toEqual({ ok: false, error: "Clave incorrecta." });
    }
  });

  it("con claves cambiadas, entran las nuevas y no las viejas", () => {
    const r = editarClaves(nuevo(), { dueno: "9999", 1: "5555", 2: "777777" });
    if (!r.ok) throw new Error("debía guardar");
    expect(entrar(r.estado, "9999")).toEqual({ ok: true, rol: "dueno" });
    expect(entrar(r.estado, "5555")).toEqual({ ok: true, rol: 1 });
    expect(entrar(r.estado, "777777")).toEqual({ ok: true, rol: 2 });
    expect(entrar(r.estado, "1234")).toEqual({ ok: false, error: "Clave incorrecta." });
  });
});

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

describe("el dueño cambia las claves", () => {
  it("de 4 a 6 números se guardan", () => {
    const r = editarClaves(nuevo(), { dueno: "4321", 1: "123456", 2: " 8888 " });
    expect(r.ok).toBe(true);
    if (r.ok) expect(clavesDe(r.estado)).toEqual({ dueno: "4321", 1: "123456", 2: "8888" });
  });

  it("con 3 o 7 números, o con letras, no se guarda y el estado no cambia", () => {
    const e = nuevo();
    const antes = JSON.stringify(e);
    for (const mala of ["123", "1234567", "12a4", "12 34", "", "١٢٣٤"]) {
      const r = editarClaves(e, { dueno: mala, 1: "1111", 2: "2222" });
      expect(r).toEqual({ ok: false, errores: { dueno: "La clave va con 4 a 6 números." } });
    }
    expect(editarClaves(e, { dueno: "1234", 1: "1111", 2: "22x2" })).toEqual({ ok: false, errores: { 2: "La clave va con 4 a 6 números." } });
    expect(JSON.stringify(e)).toBe(antes);
    expect(clavesDe(e)).toEqual(CLAVES_DEMO);
  });

  it("las tres tienen que ser distintas", () => {
    const e = nuevo();
    const antes = JSON.stringify(e);
    expect(editarClaves(e, { dueno: "1111", 1: "1111", 2: "2222" })).toEqual({
      ok: false,
      errores: { 1: "Tiene que ser distinta de las otras dos." },
    });
    expect(editarClaves(e, { dueno: "5555", 1: "5555", 2: "5555" })).toEqual({
      ok: false,
      errores: { 1: "Tiene que ser distinta de las otras dos.", 2: "Tiene que ser distinta de las otras dos." },
    });
    expect(editarClaves(e, { dueno: "1234", 1: "2222", 2: "2222" })).toEqual({
      ok: false,
      errores: { 2: "Tiene que ser distinta de las otras dos." },
    });
    expect(JSON.stringify(e)).toBe(antes);
  });
});

describe("el rol queda en la pestaña", () => {
  it("lee el rol guardado", () => {
    expect(rolGuardado("dueno")).toBe("dueno");
    expect(rolGuardado("1")).toBe(1);
    expect(rolGuardado("2")).toBe(2);
  });

  it("sin nada o con algo raro, hay que volver a entrar", () => {
    for (const raro of [null, "", "3", "Dueno", " 1", "encargado", "{}"]) expect(rolGuardado(raro)).toBeNull();
  });

  it("tiene su propia clave", () => {
    expect(CLAVE_ACCESO).toBe("demo-lavadero:acceso");
  });
});

describe("S10: la pista de claves no regala las claves del dueño", () => {
  it("con las claves de la demo, la pista las muestra", () => {
    expect(pistaDeClaves(nuevo())).toEqual(CLAVES_DEMO);
  });
  it("después de que el dueño cambia las claves, la pista desaparece", () => {
    const r = editarClaves(nuevo(), { dueno: "9876", 1: "1111", 2: "2222" });
    if (!r.ok) throw new Error("debería aceptar las claves");
    expect(pistaDeClaves(r.estado)).toBeNull();
    expect(entrar(r.estado, "1234")).toEqual({ ok: false, error: "Clave incorrecta." });
  });
});

// Lo que Demo, Lateral y BarrasMovil muestran sale de estas funciones: no deciden nada por su cuenta.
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

  it("al encargado, el resumen del dueño le llega como aviso común, sin «Ver en Finanzas»", () => {
    const deshacer = (e: ReturnType<typeof nuevo>) => e;
    const delDueno = { texto: "Resumen enviado", persona: "dueno" as const, enlace: "https://wa.me/1", deshacer };
    for (const rol of [1, 2] as const) {
      expect(novedadParaRol(rol, delDueno)).toEqual({ ...delDueno, persona: "cliente" });
    }
    expect(delDueno.persona).toBe("dueno");
  });

  it("el dueño recibe la novedad tal cual; las demás no cambian para nadie", () => {
    const delDueno = { texto: "Resumen enviado", persona: "dueno" as const };
    expect(novedadParaRol("dueno", delDueno)).toBe(delDueno);
    const alCliente = { texto: "Aviso enviado", persona: "cliente" as const };
    const sinPersona: { texto: string; persona?: "cliente" | "dueno" } = { texto: "Listo, se deshizo." };
    for (const rol of ["dueno", 1, 2] as const) {
      expect(novedadParaRol(rol, alCliente)).toBe(alCliente);
      expect(novedadParaRol(rol, sinPersona)).toBe(sinPersona);
      expect(novedadParaRol(rol, null)).toBeNull();
    }
  });
});

const pestana = (inicial: Record<string, string> = {}) => {
  const datos = new Map(Object.entries(inicial));
  const almacen: Almacen = {
    getItem: (k) => datos.get(k) ?? null,
    setItem: (k, v) => void datos.set(k, v),
    removeItem: (k) => void datos.delete(k),
  };
  return { almacen, datos };
};
const rota: Almacen = {
  getItem: () => {
    throw new Error("sin permiso");
  },
  setItem: () => {
    throw new Error("sin permiso");
  },
  removeItem: () => {
    throw new Error("sin permiso");
  },
};

describe("S10: guardar y leer el rol en la pestaña", () => {
  it("sin nada guardado, hay que entrar", () => {
    expect(leerRol(pestana().almacen)).toBeNull();
  });

  it("con algo raro guardado, hay que entrar", () => {
    for (const raro of ["x", "3", "", "Dueno", " 1"]) expect(leerRol(pestana({ [CLAVE_ACCESO]: raro }).almacen)).toBeNull();
  });

  it("cada rol guardado se vuelve a leer igual", () => {
    for (const rol of ["dueno", 1, 2] as const) {
      const { almacen, datos } = pestana();
      escribirRol(almacen, rol);
      expect(datos.get(CLAVE_ACCESO)).toBe(String(rol));
      expect(leerRol(almacen)).toBe(rol);
    }
  });

  it("salir (null) borra el rol guardado y vuelve a Entrar", () => {
    const { almacen, datos } = pestana({ [CLAVE_ACCESO]: "dueno", otra: "queda" });
    escribirRol(almacen, null);
    expect(datos.has(CLAVE_ACCESO)).toBe(false);
    expect(datos.get("otra")).toBe("queda");
    expect(leerRol(almacen)).toBeNull();
  });

  it("si la pestaña no deja leer ni escribir, hay que entrar y no se rompe", () => {
    expect(leerRol(rota)).toBeNull();
    expect(() => escribirRol(rota, "dueno")).not.toThrow();
    expect(() => escribirRol(rota, null)).not.toThrow();
  });
});
