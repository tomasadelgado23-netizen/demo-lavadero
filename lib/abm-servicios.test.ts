import { describe, expect, it } from "vitest";
import {
  adelantarDias,
  cargarAuto,
  crearAdicional,
  crearServicio,
  editarAdicional,
  editarServicio,
  marcarListo,
  ofrecerAdicional,
  ofrecerServicio,
  type DatosAuto,
} from "./acciones";
import { delLocal } from "./cambios";
import { chatDe, historial, sinCobrar } from "./consultas";
import { pesos } from "./formato";
import { adicionalesOfrecidos, serviciosOfrecidos, trabajoDe } from "./negocio";
import { crearSemilla } from "./semilla";
import type { Estado, Lavado, LocalId } from "./tipos";

// S37: alta, baja («deja de ofrecerse») y modificación de servicios y adicionales, en el local donde estás.

const HOY = Date.UTC(2026, 11, 8);
const nuevo = () => crearSemilla(HOY);

/** Sin clientes ni actividad, para que «Pasar días» no traiga ceras de la semilla. */
function vacio(): Estado {
  const s = nuevo();
  const limpio = (local: LocalId) => ({ ...s.locales[local], avisos: [], chats: {}, contactos: [], pendientes: {} });
  return { ...s, clientes: [], lavados: [], locales: { 1: limpio(1), 2: limpio(2) } };
}

type Resultado = { ok: true; estado: Estado } | { ok: false; errores: Record<string, string | undefined> };
function bien(r: Resultado): Estado {
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
}

const AUTO = { patente: "AB123CD", telefono: "3515551234" };
function cargar(e: Estado, datos: Omit<DatosAuto, "patente" | "telefono">) {
  const r = cargarAuto(e, { ...AUTO, ...datos });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, lavado: r.estado.lavados.at(-1) as Lavado };
}

const ofrecidos = (e: Estado, local: LocalId) => serviciosOfrecidos(delLocal(e, local).catalogo).map((s) => s.nombre);
const motos = (e: Estado) => bien(crearServicio(e, 2, { nombre: "Lavado de motos", descripcion: "Moto completa.", precio: "18.000" }));
const idDe = (e: Estado, local: LocalId, nombre: string) =>
  delLocal(e, local).catalogo.servicios.find((s) => s.nombre === nombre)?.id ?? "";

describe("alta de un servicio, en el local donde estás (S37)", () => {
  it("se ofrece en el Local 2 a su precio y el Local 1 no lo tiene", () => {
    const e = motos(nuevo());
    expect(ofrecidos(e, 2)).toEqual(["Tradicional", "Intermedio", "Premium", "Super premium", "Lavado de motos"]);
    expect(ofrecidos(e, 1)).not.toContain("Lavado de motos");
    expect(delLocal(e, 1).catalogo).toEqual(delLocal(nuevo(), 1).catalogo);

    const id = idDe(e, 2, "Lavado de motos");
    const { e: cargado, lavado } = cargar(e, { servicio: id, local: 2 });
    expect(lavado.importe).toBe(18000);
    expect(trabajoDe(cargado, lavado)).toBe("Lavado de motos");
    expect(sinCobrar(marcarListo(cargado, lavado.id), 2).map((l) => l.id)).toContain(lavado.id);
    const listo = marcarListo(cargado, lavado.id);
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
    const otro = cargarAuto(editado, { patente: "AC456EF", telefono: "3515552222", servicio: "intermedio", local: 1 });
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

describe("baja: deja de ofrecerse (S37)", () => {
  it("no se ofrece ni se carga; lo ya lavado sigue con su nombre; se vuelve a ofrecer", () => {
    const { e, lavado } = cargar(nuevo(), { servicio: "intermedio", local: 1 });
    const baja = bien(ofrecerServicio(e, 1, "intermedio", false));
    expect(ofrecidos(baja, 1)).not.toContain("Intermedio");
    expect(ofrecidos(baja, 2)).toContain("Intermedio");
    expect(cargarAuto(baja, { patente: "AC456EF", telefono: "3515552222", servicio: "intermedio", local: 1 })).toEqual({
      ok: false,
      errores: { servicio: "Ese servicio no se ofrece en Local 1." },
    });
    const visita = historial(baja, 1, lavado.clienteId)[0];
    expect(trabajoDe(baja, visita)).toBe("Intermedio");

    const vuelve = bien(ofrecerServicio(baja, 1, "intermedio", true));
    expect(ofrecidos(vuelve, 1)).toEqual(["Tradicional", "Intermedio", "Premium", "Super premium"]);
  });

  it("no se puede dejar sin servicios a un local", () => {
    const tresMenos = ["tradicional", "intermedio", "premium"].reduce((x, id) => bien(ofrecerServicio(x, 1, id, false)), nuevo());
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
    const futuro = adelantarDias(marcarListo(e, lavado.id), 60);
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
    const futuro = adelantarDias(marcarListo(e, lavado.id), 60);
    const aviso = delLocal(futuro, 2).avisos.find((a) => a.clienteId === lavado.clienteId && a.tipo === "premium");
    expect(aviso?.texto).toContain("premium con cera");
  });
});
