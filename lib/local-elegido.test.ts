import { describe, expect, it } from "vitest";
import { CLAVE_LOCAL, localGuardado } from "./local-elegido";

// S32: el encargado elige el local una vez y la demo se acuerda (T46).
describe("el local elegido al entrar", () => {
  it("lee el local que se guardó", () => {
    expect(localGuardado("1")).toBe(1);
    expect(localGuardado("2")).toBe(2);
  });

  it("sin nada guardado, todavía no eligió: se muestra «¿En qué local estás?»", () => {
    expect(localGuardado(null)).toBeNull();
    expect(localGuardado("")).toBeNull();
  });

  it("lo que no es un local se ignora y se vuelve a preguntar", () => {
    for (const raro of ["3", "0", "-1", "1.5", "local 1", " 1", "ambos", "null", "{}"]) {
      expect(localGuardado(raro)).toBeNull();
    }
  });

  it("tiene su propia clave, aparte de la del estado de la demo", () => {
    expect(CLAVE_LOCAL).toBe("demo-lavadero:local");
  });
});
