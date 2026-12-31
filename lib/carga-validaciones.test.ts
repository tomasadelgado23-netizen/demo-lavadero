// Alta del auto (S1 de la revisión del 14/12): el nombre es dato principal y
// la patente frena la carga si no es una argentina de auto, camioneta o moto. Datos inventados.
import { describe, expect, it } from "vitest";
import { cargarAuto, type DatosAuto } from "./acciones";
import { adelantarDias } from "./pruebas/adelantar";
import { nombreDeLaCarga } from "./consultas";
import { analizarPatente } from "./patente";
import { HOY, nuevo } from "./pruebas/acciones";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado } from "./tipos";
import { secarYListo } from "./pruebas/listo";

const NUEVO: DatosAuto = { patente: "AB 123 CD", telefono: "351 555 1234", servicio: "tradicional", local: 1, nombre: "Rita Benítez" };
const ERROR_PATENTE = "Revisá la patente. Auto o camioneta: AAA 000 o AA 000 AA. Moto: 000 AAA o A 000 AAA.";

function cargado(e: Estado, datos: DatosAuto) {
  const r = cargarAuto(e, datos);
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, lavado: r.estado.lavados.at(-1) as Lavado };
}

describe("el nombre del cliente nuevo es obligatorio", () => {
  it.each([undefined, "", "   "])("con el nombre %j no carga, lo pide y no toca nada", (nombre) => {
    const e = nuevo();
    const antes = structuredClone(e);
    expect(cargarAuto(e, { ...NUEVO, nombre })).toEqual({ ok: false, errores: { nombre: "Poné el nombre del cliente." } });
    expect(e).toEqual(antes);
  });

  it("con nombre, el cliente nuevo queda con ese nombre, sin espacios de más", () => {
    const { e, lavado } = cargado(nuevo(), { ...NUEVO, nombre: "  Rita   Benítez " });
    expect(e.clientes.find((c) => c.id === lavado.clienteId)?.nombre).toBe("Rita Benítez");
  });

  it("un cliente que ya existe pero quedó sin nombre también lo tiene que dar", () => {
    const base = nuevo();
    const sinNombre = { ...base, clientes: base.clientes.map((c, i) => (i === 3 ? { ...c, nombre: null } : c)) };
    const r = cargarAuto(sinNombre, { ...NUEVO, patente: base.clientes[3].autos[0], nombre: "" });
    expect(r).toEqual({ ok: false, errores: { nombre: "Poné el nombre del cliente." } });
  });
});

describe("el cliente conocido trae su nombre y se puede corregir", () => {
  it("por la patente: precarga el nombre guardado y carga sin escribirlo", () => {
    const base = nuevo();
    const marta = base.clientes[0];
    expect(nombreDeLaCarga(base, marta.autos[0].toLowerCase(), "")).toBe("Marta Quiroga");
    const { e, lavado } = cargado(base, { ...NUEVO, patente: marta.autos[0], telefono: marta.telefono, nombre: "" });
    expect(lavado.clienteId).toBe(marta.id);
    expect(e.clientes.find((c) => c.id === marta.id)?.nombre).toBe("Marta Quiroga");
  });

  it("por el teléfono: un auto nuevo de alguien que ya vino trae su nombre y se suma a su ficha", () => {
    const base = nuevo();
    const raul = base.clientes[1];
    expect(nombreDeLaCarga(base, "AE 111 AA", raul.telefono)).toBe("Raúl Ledesma");
    const { e, lavado } = cargado(base, { ...NUEVO, patente: "AE 111 AA", telefono: raul.telefono, nombre: undefined });
    expect(lavado.clienteId).toBe(raul.id);
    expect(e.clientes).toHaveLength(base.clientes.length);
    expect(e.clientes.find((c) => c.id === raul.id)?.autos).toContain("AE111AA");
  });

  it("si se cambia el nombre precargado, queda cambiado en la ficha", () => {
    const base = nuevo();
    const marta = base.clientes[0];
    const { e } = cargado(base, { ...NUEVO, patente: marta.autos[0], telefono: marta.telefono, nombre: "Marta B. Quiroga" });
    expect(e.clientes.find((c) => c.id === marta.id)?.nombre).toBe("Marta B. Quiroga");
  });

  it("sin cliente conocido no precarga nada", () => {
    expect(nombreDeLaCarga(nuevo(), "AE 111 AA", "351 777 0000")).toBe("");
  });
});

describe("la patente tiene que ser de auto, camioneta o moto", () => {
  it.each(["Q 7", "AB 1", "1234567", "ABCDEFG", "QA 004 A", "12 ABC", "A 123 BC", "ABCD123", "AB 123 C", "QA-004!!", "ABCDEFGHIJKLMNO"])(
    "con %j no carga, dice cómo es y no toca nada",
    (patente) => {
      const e = nuevo();
      const antes = structuredClone(e);
      expect(cargarAuto(e, { ...NUEVO, patente })).toEqual({ ok: false, errores: { patente: ERROR_PATENTE } });
      expect(e).toEqual(antes);
    },
  );

  it.each([
    ["abc 123", "ABC123"],
    ["ABC-123", "ABC123"],
    ["aa 123 bb", "AA123BB"],
    [" AA-123-BB ", "AA123BB"],
    ["Aa123bB", "AA123BB"],
  ])("%j se carga como %s", (patente, guardada) => {
    expect(cargado(nuevo(), { ...NUEVO, patente }).lavado.patente).toBe(guardada);
  });

  it("vacía, pide la patente", () => {
    const r = cargarAuto(nuevo(), { ...NUEVO, patente: " - " });
    expect(r).toEqual({ ok: false, errores: { patente: "Falta la patente." } });
  });

  it("los datos de ejemplo usan solo patentes válidas y todos los clientes tienen nombre, también los días siguientes", () => {
    const { e: conNuevo, lavado } = cargado(crearSemilla(HOY), NUEVO);
    const e = adelantarDias(secarYListo(conNuevo, lavado.id), 3);
    for (const c of e.clientes) {
      expect(c.nombre).toBeTruthy();
      for (const p of c.autos) expect(analizarPatente(p).error, p).toBeNull();
    }
    for (const l of e.lavados) expect(analizarPatente(l.patente).error, l.patente).toBeNull();
  });
});
