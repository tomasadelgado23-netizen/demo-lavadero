import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { crearXlsx } from "@/test/xlsx";
import { USO, leerArgumentos, leerHojas } from "./cli";

/**
 * El importador de la línea de comandos (S6) con una planilla inventada que se
 * arma en el test (nunca la real): los argumentos, la hoja BALANCE y la forma
 * en que `read-excel-file` entrega las hojas.
 */

let carpeta: string;
let ruta: string;

beforeAll(() => {
  carpeta = mkdtempSync(join(tmpdir(), "importar-planilla-"));
  ruta = join(carpeta, "planilla.xlsx");
  writeFileSync(
    ruta,
    crearXlsx([
      {
        nombre: "LUNES",
        filas: [
          ["LUNES 1"],
          ["BOX", "AUTO/PATENTE", "NOMRE", "TELEFONO", "EXTRA"],
          ["TERMINADO", "FIAT MOBI AB 123 CD", "Cliente Prueba", "351 555 0001", null],
          ["TERMINADO", "FORD KA 953 SE", "Otra Prueba", 3515550002, null],
          ["PROCESO", "GOL", "Sin Telefono", null, null],
        ],
      },
      {
        nombre: " Balance ",
        filas: [
          ["BALANCE", "TELEFONO"],
          ["TOTAL", "3515550099"],
        ],
      },
      {
        nombre: "MARTES",
        filas: [
          ["BOX", "AUTO/PATENTE", "NOMRE", "TELEFONO"],
          ["TERMINADO", "AB123CD", "Tercero Prueba", "3515550003"],
        ],
      },
    ]),
  );
});

afterAll(() => {
  rmSync(carpeta, { recursive: true, force: true });
});

describe("leerArgumentos", () => {
  it("una ruta, y opcionalmente --simular o --aplicar", () => {
    expect(leerArgumentos(["a.xlsx"])).toEqual({ ruta: "a.xlsx", aplicar: false });
    expect(leerArgumentos(["a.xlsx", "--simular"])).toEqual({ ruta: "a.xlsx", aplicar: false });
    expect(leerArgumentos(["--aplicar", "a.xlsx"])).toEqual({ ruta: "a.xlsx", aplicar: true });
  });

  it.each([[[]], [["a.xlsx", "b.xlsx"]], [["a.xlsx", "--borrar"]], [["a.xlsx", "--simular", "--aplicar"]], [["--aplicar"]]])("%j → el uso", (args) => {
    expect(() => leerArgumentos(args)).toThrow(USO);
  });
});

describe("leerHojas (read-excel-file)", () => {
  it("lee todas las hojas menos BALANCE (con cualquier mayúscula o espacio) y arma las filas con su encabezado", async () => {
    const { hojas, filas } = await leerHojas(ruta);
    expect(hojas).toBe(2);
    expect(filas.map((f) => f.TELEFONO)).toEqual(["351 555 0001", 3515550002, null, "3515550003"]);
    expect(filas[0]).toMatchObject({ BOX: "TERMINADO", "AUTO/PATENTE": "FIAT MOBI AB 123 CD", NOMRE: "Cliente Prueba" });
  });
});

describe("scripts/importar-planilla.ts", () => {
  // El CLI de tsx con el mismo node que corre los tests: anda igual en Windows (sin el `.bin` de POSIX).
  const tsx = createRequire(import.meta.url).resolve("tsx/cli");
  const correr = (...args: string[]) =>
    spawnSync(process.execPath, [tsx, "scripts/importar-planilla.ts", ...args], { encoding: "utf8", timeout: 60_000, env: { ...process.env, DATABASE_URL: "" } });

  it("sin la ruta sale con 1 y el uso, sin leer nada", () => {
    const r = correr();
    expect(r.status).toBe(1);
    expect(r.stderr.trim()).toBe(USO);
    expect(r.stdout).toBe("");
  });

  it("--simular cuenta sin guardar nada (ni necesita la base) y nunca muestra los datos", () => {
    const r = correr(ruta, "--simular");
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
    expect(r.stdout.trim().split("\n")).toEqual([
      "Hojas de días leídas: 2 (BALANCE no se lee)",
      "Clientes a dar de alta (uno por teléfono): 3",
      "  con nombre: 3",
      "  con patente: 2",
      "  con modelo: 2",
      "Filas omitidas: sin teléfono 1, teléfono inválido 0",
      "Patentes que no se suman porque ya son de otro cliente (dentro de la planilla): 1",
      "Simulación: no se guardó nada. Para guardar, agregá --aplicar.",
    ]);
    expect(r.stdout).not.toMatch(/Prueba|3515550|AB123CD/);
  });
});
