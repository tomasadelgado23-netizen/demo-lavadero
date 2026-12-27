import { describe, expect, it } from "vitest";
import { vistaQueVe } from "./acceso";
import { hashDe, leerRuta } from "./rutas";

describe("la sección y la vista en la URL (menos es más, S3)", () => {
  it("lee cada sección, y la vista por hora solo en Inicio", () => {
    expect(leerRuta("#inicio")).toEqual({ seccion: "mostrador", porHora: false });
    expect(leerRuta("#inicio/hora")).toEqual({ seccion: "mostrador", porHora: true });
    for (const s of ["detailing", "caja", "clientes", "avisos", "finanzas", "ajustes"] as const) expect(leerRuta(`#${s}`)).toEqual({ seccion: s, porHora: false });
    expect(leerRuta("#caja/hora")).toEqual({ seccion: "caja", porHora: false });
  });
  it("vacía o desconocida, Inicio por etapa", () => {
    for (const h of ["", "#", "#nada", "#nada/hora", "#toString", "#mostrador"]) expect(leerRuta(h)).toEqual({ seccion: "mostrador", porHora: false });
  });
  it("lo que el rol no ve vuelve a Inicio", () => {
    expect(vistaQueVe(1, leerRuta("#finanzas").seccion)).toBe("mostrador");
    expect(vistaQueVe("dueno", leerRuta("#finanzas").seccion)).toBe("finanzas");
  });
  it("escribe lo mismo que lee", () => {
    expect(hashDe("mostrador")).toBe("#inicio");
    expect(hashDe("mostrador", true)).toBe("#inicio/hora");
    expect(hashDe("caja", true)).toBe("#caja");
    expect(leerRuta(hashDe("ajustes")).seccion).toBe("ajustes");
  });
});
