import { afterEach, expect, it, vi } from "vitest";
import ErrorDeLaPantalla from "@/app/error";
import { tocar, usar } from "@/lib/pruebas/tocar";

afterEach(() => vi.unstubAllGlobals());

it("S6: en la pantalla de error el botón recarga siempre, desde el primer toque", () => {
  const reload = vi.fn();
  vi.stubGlobal("location", { reload });
  usar(ErrorDeLaPantalla, { error: new Error("x") }, (x) => tocar(x, "Volver a la pantalla"));
  expect(reload).toHaveBeenCalledTimes(1);
});
