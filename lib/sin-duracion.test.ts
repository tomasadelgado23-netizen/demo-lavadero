import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { FormularioAuto } from "@/components/FormularioAuto";
import { useBorradorAuto } from "@/components/usarBorradorAuto";
import { vacio } from "./pruebas/locales";

/** Tomás, 30/12: «le podés sacar lo de duración que sumamos ayer?? no les sirve». */
it("Cargar auto no pide duración; la hora de retiro sigue, con sus atajos", () => {
  const estado = vacio();
  const Carga = () => FormularioAuto({ estado, hacer: () => {}, local: 1, borrador: useBorradorAuto(estado), alCargar: () => {} });
  const html = renderToStaticMarkup(createElement(Carga));
  expect(html).not.toContain("Duración");
  expect(html).not.toContain("1 h 30");
  for (const t of ["Hora de retiro", "Espera en el local"]) expect(html).toContain(t);
});
