import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * «Listo sin avisar» tiraba «Algo se trabó» en Chrome nuevo: ahí
 * `scrollIntoView` devuelve una Promise, y una flecha sin llaves en un
 * `useEffect` o en un `ref` la devuelve a React, que al desmontar la llama
 * como limpieza («i is not a function»). Ningún efecto ni ref puede devolver
 * lo que devuelve `scrollIntoView`.
 */
const SIN_LLAVES = /(?:useEffect\(\s*\(\)|ref=\{\s*\(?\w+\)?)\s*=>\s*(?!\{)[^\n]*scrollIntoView/;

describe("scrollIntoView nunca se devuelve a React", () => {
  const dir = join(process.cwd(), "components");
  for (const archivo of readdirSync(dir).filter((f) => f.endsWith(".tsx"))) {
    it(archivo, () => {
      expect(readFileSync(join(dir, archivo), "utf8")).not.toMatch(SIN_LLAVES);
    });
  }
});
