import { describe, expect, it } from "vitest";
import { cargarAuto, crearAdicional, editarAdicional, editarServicio, ofrecerAdicional, ofrecerServicio } from "./acciones";
import { adelantarDias } from "./pruebas/adelantar";
import { delLocal } from "./cambios";
import { historial } from "./consultas";
import { adicionalesOfrecidos, trabajoDe } from "./negocio";
import type { Estado } from "./tipos";
import { nuevo, vacio, bien, AUTO, cargar, ofrecidos, motos, idDe } from "./pruebas/abm-servicios";
import { secarYListo } from "./pruebas/listo";

// S37: alta, baja («deja de ofrecerse») y modificación de servicios y adicionales, en el local donde estás.

describe("baja: deja de ofrecerse (S37)", () => {
  it("no se ofrece ni se carga; lo ya lavado sigue con su nombre; se vuelve a ofrecer", () => {
    const { e, lavado } = cargar(nuevo(), { servicio: "intermedio", local: 1 });
    const baja = bien(ofrecerServicio(e, 1, "intermedio", false));
    expect(ofrecidos(baja, 1)).not.toContain("Intermedio");
    expect(ofrecidos(baja, 2)).toContain("Intermedio");
    expect(cargarAuto(baja, { patente: "AC456EF", telefono: "3515552222", servicio: "intermedio", local: 1, nombre: "Rita Benítez" })).toEqual({
      ok: false,
      errores: { servicio: "Ese servicio no se ofrece en Local 1." },
    });
    const visita = historial(baja, 1, lavado.clienteId)[0];
    expect(trabajoDe(baja, visita)).toBe("Intermedio");

    const vuelve = bien(ofrecerServicio(baja, 1, "intermedio", true));
    expect(ofrecidos(vuelve, 1)).toEqual(["Tradicional", "Intermedio", "Premium", "Super premium", "Detailing"]);
  });

  it("no se puede dejar sin servicios a un local", () => {
    // El catálogo de arranque trae cinco servicios (reunión 16/12, S3: «Detailing»).
    const tresMenos = ["tradicional", "intermedio", "premium", "detailing"].reduce((x, id) => bien(ofrecerServicio(x, 1, id, false)), nuevo());
    expect(ofrecerServicio(tresMenos, 1, "superPremium", false)).toEqual({
      ok: false,
      errores: { oferta: "Tiene que quedar al menos un servicio para ofrecer en Local 1." },
    });
    expect(ofrecidos(tresMenos, 1)).toEqual(["Super premium"]);
  });
});

describe("adicionales: alta, baja y modificación (S37)", () => {
  it("uno nuevo se suma en el Local 2 y no en el 1; se cobra a su precio", () => {
    const e = bien(crearAdicional(nuevo(), 2, { nombre: "Cubiertas", precio: "8.000" }));
    const en2 = adicionalesOfrecidos(delLocal(e, 2).catalogo).find((x) => x.nombre === "Cubiertas");
    expect(en2).toMatchObject({ precio: 8000, activo: true });
    expect(adicionalesOfrecidos(delLocal(e, 1).catalogo).map((x) => x.nombre)).not.toContain("Cubiertas");
    const { e: cargado, lavado } = cargar(e, { servicio: "tradicional", extras: [en2?.id ?? ""], local: 2 });
    expect(lavado.importe).toBe(30000 + 8000);
    expect(trabajoDe(cargado, lavado)).toBe("Tradicional + cubiertas");
    expect(cargarAuto(e, { ...AUTO, servicio: "tradicional", extras: [en2?.id ?? ""], local: 1 })).toEqual({
      ok: false,
      errores: { extras: "Ese adicional no se ofrece en Local 1." },
    });
  });

  it("nombre vacío o repetido no se guarda; el precio se edita con el nombre", () => {
    const base = nuevo();
    expect(crearAdicional(base, 1, { nombre: "", precio: "8.000" })).toEqual({ ok: false, errores: { nombre: "Poné el nombre del adicional." } });
    expect(crearAdicional(base, 1, { nombre: "optica", precio: "8.000" })).toEqual({
      ok: false,
      errores: { nombre: "Ya hay un adicional «Óptica» en Local 1." },
    });
    expect(delLocal(base, 1).catalogo).toEqual(delLocal(nuevo(), 1).catalogo);
    const e = bien(editarAdicional(base, 1, "optica", { nombre: "Ópticas", precio: "12.000" }));
    expect(delLocal(e, 1).catalogo.extras.find((x) => x.id === "optica")).toMatchObject({ nombre: "Ópticas", precio: 12000 });
  });

  it("deja de ofrecerse y vuelve; lo ya lavado lo sigue nombrando; pueden quedar todos sin ofrecer", () => {
    const { e, lavado } = cargar(nuevo(), { servicio: "premium", extras: ["motor"], local: 1 });
    const baja = bien(ofrecerAdicional(e, 1, "motor", false));
    expect(adicionalesOfrecidos(delLocal(baja, 1).catalogo).map((x) => x.id)).not.toContain("motor");
    expect(trabajoDe(baja, lavado)).toBe("Premium + motor");
    const vuelve = bien(ofrecerAdicional(baja, 1, "motor", true));
    expect(adicionalesOfrecidos(delLocal(vuelve, 1).catalogo).map((x) => x.id)).toContain("motor");
    const ninguno = delLocal(e, 1).catalogo.extras.reduce((x, a) => bien(ofrecerAdicional(x, 1, a.id, false)), e);
    expect(adicionalesOfrecidos(delLocal(ninguno, 1).catalogo)).toEqual([]);
  });
});

describe("la cera, solo para Premium y Super premium (S37)", () => {
  function pasados60(servicio: (e: Estado) => string) {
    const base = motos(vacio());
    const { e, lavado } = cargar(base, { servicio: servicio(base), local: 2 });
    const futuro = adelantarDias(secarYListo(e, lavado.id), 60);
    return delLocal(futuro, 2).avisos.filter((a) => a.clienteId === lavado.clienteId && a.tipo === "premium");
  }

  it("un servicio nuevo nunca avisa que venció la cera", () => {
    expect(pasados60((e) => idDe(e, 2, "Lavado de motos"))).toEqual([]);
  });

  it("el Premium sigue avisando, aunque se llame distinto", () => {
    expect(pasados60(() => "premium")).toHaveLength(1);
    const renombrado = (e: Estado) => bien(editarServicio(e, 2, "premium", { nombre: "Premium con cera", descripcion: "", precio: "58.000" }));
    const base = renombrado(vacio());
    const { e, lavado } = cargar(base, { servicio: "premium", local: 2 });
    const futuro = adelantarDias(secarYListo(e, lavado.id), 60);
    const aviso = delLocal(futuro, 2).avisos.find((a) => a.clienteId === lavado.clienteId && a.tipo === "premium");
    expect(aviso?.texto).toContain("premium con cera");
  });
});
