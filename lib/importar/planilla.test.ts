import { describe, expect, it } from "vitest";

import { filasDeHoja, leerAuto, leerPlanilla, type Fila } from "./planilla";

/**
 * La planilla del cliente (S6): una hoja por día con BOX, AUTO/PATENTE, NOMRE
 * (así, sin la B), TELEFONO… Datos inventados: los reales nunca entran al repo.
 */
const fila = (auto: unknown, nombre: unknown, telefono: unknown): Fila => ({ BOX: "TERMINADO", "AUTO/PATENTE": auto, NOMRE: nombre, TELEFONO: telefono, EXTRA: null });

describe("leerAuto: patente solo si se reconoce, y el resto como modelo", () => {
  it.each([
    ["FIAT MOBI AB 123 CD", { patente: "AB123CD", modelo: "FIAT MOBI" }],
    ["AB123CD", { patente: "AB123CD" }],
    ["ab-123-cd gol", { patente: "AB123CD", modelo: "gol" }],
    ["ABC123", { patente: "ABC123" }],
    ["ABC-123 FORD FIESTA", { patente: "ABC123", modelo: "FORD FIESTA" }],
  ])("%s → reconoce la patente", (texto, esperado) => {
    expect(leerAuto(texto)).toEqual(esperado);
  });

  it.each([
    // Modelo y los 3 números del final de la patente: así lo anotan (reunión 10/12).
    ["FORD KA 953", { modelo: "FORD KA 953" }],
    // Modelo de 3 letras y 3 números separados: se confunde con una patente vieja, así que es modelo.
    ["GOL 953", { modelo: "GOL 953" }],
    ["PEUGEOT 208", { modelo: "PEUGEOT 208" }],
    ["  Toyota   Etios ", { modelo: "Toyota Etios" }],
  ])("%s → sin patente, el texto es el modelo", (texto, esperado) => {
    expect(leerAuto(texto)).toEqual(esperado);
  });

  it.each([
    // Modelo, los 3 números y la versión: no es una patente Mercosur aunque tenga su forma.
    ["FORD KA 953 SE", { modelo: "FORD KA 953 SE" }],
    ["FORD KA 953SE", { modelo: "FORD KA 953SE" }],
    ["CHEVROLET ONIX LT 123 AT", { modelo: "CHEVROLET ONIX LT 123 AT" }],
    ["RENAULT KWID KA953SE", { patente: "KA953SE", modelo: "RENAULT KWID" }],
  ])("%s → la patente tiene que estar sola (pegada, o separada y empezando con A como las de auto)", (texto, esperado) => {
    expect(leerAuto(texto)).toEqual(esperado);
  });

  it.each([
    // Pegada a signos: entre paréntesis, antes de una coma o un punto, o con una barra.
    ["FIAT MOBI (AB123CD)", { patente: "AB123CD", modelo: "FIAT MOBI" }],
    ["(AB 123 CD) FIAT MOBI", { patente: "AB123CD", modelo: "FIAT MOBI" }],
    ["AB123CD, FIAT MOBI", { patente: "AB123CD", modelo: "FIAT MOBI" }],
    ["FIAT MOBI AB 123 CD.", { patente: "AB123CD", modelo: "FIAT MOBI" }],
    ["GOL/AB123CD", { patente: "AB123CD", modelo: "GOL" }],
    ["GOL / AB 123 CD", { patente: "AB123CD", modelo: "GOL" }],
    ["FIAT (MOBI) AB123CD", { patente: "AB123CD", modelo: "FIAT (MOBI)" }],
    // Separadores mezclados y espacios de más.
    ["AB 123-CD", { patente: "AB123CD" }],
    ["AB 123CD", { patente: "AB123CD" }],
    ["AB-123 CD gol", { patente: "AB123CD", modelo: "gol" }],
    ["FIAT MOBI AB  123   CD", { patente: "AB123CD", modelo: "FIAT MOBI" }],
  ])("%s → la patente también entre signos o con separadores mezclados", (texto, esperado) => {
    expect(leerAuto(texto)).toEqual(esperado);
  });

  it.each([
    // Con signos alrededor, la versión del modelo sigue sin ser patente.
    ["(FORD KA 953 SE)", { modelo: "(FORD KA 953 SE)" }],
    ["FORD KA 953 SE.", { modelo: "FORD KA 953 SE." }],
    ["FORD KA 953-SE", { modelo: "FORD KA 953-SE" }],
    ["CHEVROLET ONIX LT 123 AT, gris", { modelo: "CHEVROLET ONIX LT 123 AT, gris" }],
  ])("%s → sigue siendo modelo", (texto, esperado) => {
    expect(leerAuto(texto)).toEqual(esperado);
  });

  it.each([[""], ["   "], ["953"], ["-"], ["x".repeat(31)]])("%j → ni patente ni modelo", (texto) => {
    expect(leerAuto(texto)).toEqual({});
  });
});

describe("filasDeHoja: el encabezado es la fila con TELEFONO", () => {
  it("saltea el título de arriba y arma cada fila con su encabezado; las columnas sin encabezado no van", () => {
    const hoja = [
      ["LUNES", null, null, null, null],
      ["BOX", "AUTO/PATENTE", "NOMRE", "TELEFONO", null],
      ["TERMINADO", "FORD KA 953", "Cliente Prueba", "3515550001", "TOTAL DIA"],
      ["PROCESO", "GOL"],
    ];
    expect(filasDeHoja(hoja)).toEqual([
      { BOX: "TERMINADO", "AUTO/PATENTE": "FORD KA 953", NOMRE: "Cliente Prueba", TELEFONO: "3515550001" },
      { BOX: "PROCESO", "AUTO/PATENTE": "GOL", NOMRE: null, TELEFONO: null },
    ]);
  });

  it("una hoja sin columna de teléfono (BALANCE) no da filas", () => {
    expect(filasDeHoja([["BALANCE", null], ["TOTAL", 1]])).toEqual([]);
  });
});

describe("leerPlanilla: un cliente por teléfono, de todas las hojas", () => {
  it("junta las filas del mismo teléfono (escrito de cualquier forma) en un solo cliente", () => {
    const r = leerPlanilla([
      fila("FORD KA 953", "Cliente Prueba", "351 555 0001"),
      fila("FORD KA 953", "Cliente Prueba", "0351 15 5550001"),
      fila("GOL 111", "Otra Prueba", 3515550002),
      fila("FORD KA 953", "Cliente Prueba", "+54 9 351 555 0001"),
    ]);
    expect(r.clientes).toEqual([
      { nombre: "Cliente Prueba", telefono: "3515550001", modelo: "FORD KA 953" },
      { nombre: "Otra Prueba", telefono: "3515550002", modelo: "GOL 111" },
    ]);
    expect(r.omitidas).toEqual({ sinTelefono: 0, telefonoInvalido: 0 });
  });

  it("el nombre es el que más se repite para ese teléfono (vacíos no cuentan; empate: el primero)", () => {
    const r = leerPlanilla([
      fila("GOL", "Cliente", "3515550001"),
      fila("GOL", "Cliente Prueba", "3515550001"),
      fila("GOL", "  ", "3515550001"),
      fila("GOL", "cliente  prueba", "3515550001"),
      fila("KA", "Uno Prueba", "3515550002"),
      fila("KA", "Dos Prueba", "3515550002"),
      fila("KA", null, "3515550003"),
    ]);
    expect(r.clientes.map((c) => c.nombre)).toEqual(["Cliente Prueba", "Uno Prueba", null]);
  });

  it("la patente reconocible va como patente; si no, el texto queda como modelo", () => {
    const r = leerPlanilla([
      fila("FIAT MOBI AB 123 CD", "Cliente Prueba", "3515550001"),
      fila("FORD KA 953", "Otra Prueba", "3515550002"),
      fila(null, "Sin Auto", "3515550003"),
    ]);
    expect(r.clientes).toEqual([
      { nombre: "Cliente Prueba", telefono: "3515550001", patente: "AB123CD", modelo: "FIAT MOBI" },
      { nombre: "Otra Prueba", telefono: "3515550002", modelo: "FORD KA 953" },
      { nombre: "Sin Auto", telefono: "3515550003" },
    ]);
  });

  it("de varias filas del mismo teléfono, la patente y el modelo que más se repiten", () => {
    const r = leerPlanilla([
      fila("GOL", "Cliente Prueba", "3515550001"),
      fila("AB123CD", "Cliente Prueba", "3515550001"),
      fila("FIAT MOBI", "Cliente Prueba", "3515550001"),
      fila("FIAT MOBI", "Cliente Prueba", "3515550001"),
    ]);
    expect(r.clientes).toEqual([{ nombre: "Cliente Prueba", telefono: "3515550001", patente: "AB123CD", modelo: "FIAT MOBI" }]);
  });

  it("las filas sin teléfono o con uno que no es celular se saltean y se cuentan; las vacías, ni se cuentan", () => {
    const r = leerPlanilla([
      fila("FORD KA 953", "Cliente Prueba", null),
      fila("GOL", "Otra Prueba", "  "),
      fila("GOL", "Otra Prueba", "12345"),
      fila(null, null, null),
      { BOX: null, "AUTO/PATENTE": null, NOMRE: null, TELEFONO: null, EXTRA: null, "": "TOTAL DIA" },
      fila("KA", "Cliente Prueba", "3515550001"),
    ]);
    expect(r.clientes).toEqual([{ nombre: "Cliente Prueba", telefono: "3515550001", modelo: "KA" }]);
    expect(r.omitidas).toEqual({ sinTelefono: 2, telefonoInvalido: 1 });
  });

  it("acepta los encabezados bien escritos (NOMBRE, TELÉFONO) y con espacios de más", () => {
    const r = leerPlanilla([{ " AUTO / PATENTE ": "KA", "NOMBRE ": "Cliente Prueba", TELÉFONO: "3515550001" }]);
    expect(r.clientes).toEqual([{ nombre: "Cliente Prueba", telefono: "3515550001", modelo: "KA" }]);
  });

  it("sin filas, nada", () => {
    expect(leerPlanilla([])).toEqual({ clientes: [], omitidas: { sinTelefono: 0, telefonoInvalido: 0 } });
  });
});
