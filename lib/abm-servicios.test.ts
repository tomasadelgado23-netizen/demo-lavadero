import { describe, expect, it } from "vitest";
import { cargarAuto, crearServicio, editarServicio, ofrecerServicio } from "./acciones";
import { delLocal } from "./cambios";
import { chatDe, sinCobrar } from "./consultas";
import { pesos } from "./formato";
import { trabajoDe } from "./negocio";
import type { Lavado } from "./tipos";
import { nuevo, bien, AUTO, cargar, ofrecidos, motos, idDe } from "./pruebas/abm-servicios";
import { secarYListo } from "./pruebas/listo";

// S37: alta, baja («deja de ofrecerse») y modificación de servicios y adicionales, en el local donde estás.

describe("alta de un servicio, en el local donde estás (S37)", () => {
  it("se ofrece en el Local 2 a su precio y el Local 1 no lo tiene", () => {
    const e = motos(nuevo());
    expect(ofrecidos(e, 2)).toEqual(["Tradicional", "Intermedio", "Premium", "Super premium", "Detailing", "Lavado de motos"]);
    expect(ofrecidos(e, 1)).not.toContain("Lavado de motos");
    expect(delLocal(e, 1).catalogo).toEqual(delLocal(nuevo(), 1).catalogo);

    const id = idDe(e, 2, "Lavado de motos");
    const { e: cargado, lavado } = cargar(e, { servicio: id, local: 2 });
    expect(lavado.importe).toBe(18000);
    expect(trabajoDe(cargado, lavado)).toBe("Lavado de motos");
    expect(sinCobrar(secarYListo(cargado, lavado.id), 2).map((l) => l.id)).toContain(lavado.id);
    const listo = secarYListo(cargado, lavado.id);
    expect(chatDe(listo, 2, lavado.clienteId).at(-1)?.texto).toContain(`Lavado de motos: ${pesos(18000)}`);
  });

  it("en el Local 1 no se puede cargar un servicio del Local 2", () => {
    const e = motos(nuevo());
    const r = cargarAuto(e, { ...AUTO, servicio: idDe(e, 2, "Lavado de motos"), local: 1 });
    expect(r).toEqual({ ok: false, errores: { servicio: "Ese servicio no se ofrece en Local 1." } });
  });

  it("la descripción es opcional y el nombre se guarda sin espacios de más", () => {
    const e = bien(crearServicio(nuevo(), 1, { nombre: "  Solo  interior ", descripcion: "", precio: "$ 22.000" }));
    expect(delLocal(e, 1).catalogo.servicios.at(-1)).toMatchObject({ nombre: "Solo interior", descripcion: "", precio: 22000, activo: true });
  });

  it("nombre vacío, largo o repetido (sin mirar acentos ni mayúsculas) no se guarda y el estado queda igual", () => {
    const base = nuevo();
    const casos: [string, string][] = [
      ["   ", "Poné el nombre del servicio."],
      ["Un nombre larguísimo de más de treinta", "El nombre tiene hasta 30 letras."],
      ["intermedio", "Ya hay un servicio «Intermedio» en Local 1."],
      ["SÚPER  PREMIUM", "Ya hay un servicio «Super premium» en Local 1."],
    ];
    for (const [nombre, error] of casos) {
      expect(crearServicio(base, 1, { nombre, descripcion: "", precio: "10.000" })).toEqual({ ok: false, errores: { nombre: error } });
    }
    expect(delLocal(base, 1).catalogo).toEqual(delLocal(nuevo(), 1).catalogo);
  });

  it("también choca con uno que no se ofrece, y dice cómo volver a ofrecerlo", () => {
    const e = bien(ofrecerServicio(nuevo(), 1, "intermedio", false));
    expect(crearServicio(e, 1, { nombre: "Intermedio", descripcion: "", precio: "10.000" })).toEqual({
      ok: false,
      errores: { nombre: "Ya hay un servicio «Intermedio» en Local 1, que no se ofrece: tocá «Volver a ofrecer»." },
    });
  });

  it("el precio sigue las reglas de siempre: sin cero, sin centavos, sin negativos", () => {
    for (const precio of ["0", "1500,50", "-1", ""]) {
      const r = crearServicio(nuevo(), 1, { nombre: "Motos", descripcion: "", precio });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errores.precio).toBeTruthy();
    }
  });
});

describe("modificación (S37)", () => {
  it("nombre y precio nuevos valen para lo que se carga después; lo cargado guarda su importe y muestra el nombre de hoy", () => {
    const { e, lavado } = cargar(nuevo(), { servicio: "intermedio", local: 1 });
    const editado = bien(editarServicio(e, 1, "intermedio", { nombre: "Intermedio plus", descripcion: "Con butacas.", precio: "40.000" }));
    const antes = editado.lavados.find((l) => l.id === lavado.id) as Lavado;
    expect(antes.importe).toBe(36000);
    expect(trabajoDe(editado, antes)).toBe("Intermedio plus");
    const otro = cargarAuto(editado, { patente: "AC456EF", telefono: "3515552222", servicio: "intermedio", local: 1, nombre: "Rita Benítez" });
    if (!otro.ok) throw new Error("no cargó");
    expect(otro.estado.lavados.at(-1)?.importe).toBe(40000);
    expect(delLocal(editado, 2).catalogo).toEqual(delLocal(nuevo(), 2).catalogo);
  });

  it("puede quedarse con su propio nombre (cambiando mayúsculas), pero no tomar el de otro", () => {
    const e = bien(editarServicio(nuevo(), 1, "premium", { nombre: "PREMIUM", descripcion: "x", precio: "58.000" }));
    expect(delLocal(e, 1).catalogo.servicios.find((s) => s.id === "premium")?.nombre).toBe("PREMIUM");
    expect(editarServicio(nuevo(), 1, "premium", { nombre: "Tradicional", descripcion: "x", precio: "58.000" })).toEqual({
      ok: false,
      errores: { nombre: "Ya hay un servicio «Tradicional» en Local 1." },
    });
  });
});
