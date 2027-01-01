// Tomás, 31/12: la nota («no tocar el baúl») vale para esa visita; aparte, una fija del cliente («sin siliconas»).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { CampoNota } from "@/components/DatosOpcionalesAuto";
import { DetalleDelAuto } from "@/components/DetalleDelAuto";
import { FormularioAuto } from "@/components/FormularioAuto";
import { ListaSalidas } from "@/components/ListaSalidas";
import { TarjetaDelAuto } from "@/components/TarjetaDelAuto";
import { useBorradorAuto, type BorradorAuto } from "@/components/usarBorradorAuto";
import { cargarAuto, type DatosAuto } from "./acciones";
import { vacio } from "./pruebas/locales";
import { secarYListo } from "./pruebas/listo";
import { buscarNodo, tocar, usar } from "./pruebas/tocar";
import { formaValida } from "./servidor/forma";
import type { Estado } from "./tipos";

const nada = () => {};
const texto = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const DATOS: DatosAuto = { patente: "AB123CD", telefono: "3515550142", nombre: "Lucía", servicio: "tradicional", local: 1, salida: "18:00" };
const cargado = (e: Estado, cambio: Partial<DatosAuto> = {}) => {
  const r = cargarAuto(e, { ...DATOS, ...cambio });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, l: r.estado.lavados.at(-1)!, c: r.estado.clientes[0] };
};

it("la de la visita queda en ese lavado y no en el cliente; la fija, como siempre", () => {
  const { e, l, c } = cargado(vacio(), { nota: "Sin siliconas", notaVisita: "  No tocar el baúl " });
  expect(l.notaVisita).toBe("No tocar el baúl");
  expect(c.nota).toBe("Sin siliconas");
  const otra = cargado(secarYListo(e, l.id, false));
  expect(otra.l).not.toHaveProperty("notaVisita");
  expect(otra.c.nota).toBe("Sin siliconas");
});

it("vacía no se guarda, y un comando de antes da lo mismo que antes", () => {
  expect(cargado(vacio(), { notaVisita: "  " }).l).not.toHaveProperty("notaVisita");
  const { l, c } = cargado(vacio(), { nota: "Rayón" });
  expect(l).not.toHaveProperty("notaVisita");
  expect(c.nota).toBe("Rayón");
  expect(formaValida("cargarAuto", { ...DATOS, notaVisita: "x" })).toBe(true);
  expect(formaValida("cargarAuto", { ...DATOS, notaVisita: 3 })).toBe(false);
});

it("la tarjeta, «Por hora» y el detalle muestran las dos; con una sola, esa", () => {
  const { e, l } = cargado(vacio(), { nota: "Sin siliconas", notaVisita: "No tocar el baúl" });
  for (const h of [createElement(TarjetaDelAuto, { lavado: l, estado: e, hacer: nada, abrir: nada }), createElement(ListaSalidas, { estado: e, local: 1, hacer: nada, abrir: nada })]) {
    expect(texto(renderToStaticMarkup(h))).toMatch(/Nota: No tocar el baúl .*Nota fija: Sin siliconas/);
  }
  const detalle = texto(renderToStaticMarkup(createElement(DetalleDelAuto, { lavado: l, estado: e, hacer: nada, ir: nada } as never)));
  expect(detalle).toContain("Nota No tocar el baúl");
  expect(detalle).toContain("Nota fija Sin siliconas");
  const una = cargado(vacio(), { notaVisita: "No tocar el baúl" });
  expect(texto(renderToStaticMarkup(createElement(DetalleDelAuto, { lavado: una.l, estado: una.e, hacer: nada, ir: nada } as never)))).not.toContain("Nota fija");
});

it("al cargar: la fija se lee, la de la visita arranca vacía y cada una va por su lado", () => {
  vi.stubGlobal("document", { getElementById: () => null, querySelector: () => null });
  const antes = cargado(vacio(), { nota: "Sin siliconas" });
  const estado = secarYListo(antes.e, antes.l.id, false);
  const hacer = vi.fn();
  let b!: BorradorAuto;
  const Carga = () => FormularioAuto({ estado, hacer, local: 1, borrador: (b = useBorradorAuto(estado)), alCargar: nada });
  const enviar = (x: Parameters<typeof buscarNodo>[0]) => (buscarNodo(x, (n) => n.type === "form").props.onSubmit as (ev: unknown) => void)({ preventDefault: nada, timeStamp: 9.5e8 });
  const x = usar(Carga, {}, () => b.escribirPatente("AF999ZZ"), () => b.escribirTelefono("3515550142"), () => b.setServicio("tradicional"), () => b.setEsperaEnLocal(true), () => b.setNotaVisita("No tocar el baúl"));
  const h = renderToStaticMarkup(x);
  expect(h).toMatch(/id="campo-nota"[^>]*value="No tocar el baúl"/);
  expect(texto(h)).toContain("Cambiar la fija Siempre: Sin siliconas");
  expect(h).not.toContain("campo-nota-fija");
  usar(Carga, {}, () => b.escribirPatente("AF999ZZ"), () => b.escribirTelefono("3515550142"), () => b.setServicio("tradicional"), () => b.setEsperaEnLocal(true), () => b.setNotaVisita("No tocar el baúl"), enviar);
  expect(hacer.mock.calls[0][0].datos).toMatchObject({ notaVisita: "No tocar el baúl" });
  expect(hacer.mock.calls[0][0].datos).not.toHaveProperty("nota");
  expect(b.notaVisita).toBe("");
  vi.unstubAllGlobals();
});

it("la nota fija se abre desde el rótulo, y tocada queda a la vista", () => {
  const props = { visita: { valor: "", cambiar: nada }, fija: { valor: "Sin siliconas", cambiar: nada }, fijaTocada: false };
  const abierta = renderToStaticMarkup(usar(CampoNota, props, (x) => tocar(x, "Cambiar la fija")));
  expect(abierta).toMatch(/id="campo-nota-fija"[^>]*value="Sin siliconas"/);
  expect(abierta).not.toContain("Siempre:");
  expect(renderToStaticMarkup(usar(CampoNota, { ...props, fijaTocada: true }))).toContain("campo-nota-fija");
  // Vaciarla para escribirla de nuevo no la cierra debajo del dedo.
  let valor = "Sin";
  const Viva = () => CampoNota({ ...props, fija: { valor, cambiar: (v) => void (valor = v) }, fijaTocada: valor !== "" });
  const x = usar(Viva, {}, (y) => (buscarNodo(y, (n) => n.props.id === "campo-nota-fija").props.onChange as (ev: unknown) => void)({ target: { value: "" } }));
  expect(renderToStaticMarkup(x)).toContain("campo-nota-fija");
  expect(texto(renderToStaticMarkup(usar(CampoNota, { ...props, fija: { valor: "", cambiar: nada } })))).toBe("Nota de esta visita Agregar nota fija");
});
