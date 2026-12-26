// «¿Bloqueo la carga de una patente que ya está en "Para retirar"?» — «si bloqueala» (Tomás).
// Regla solo de lo nuevo (`admitir`): lo ya aceptado se reaplica igual al rearmar el estado.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FormularioAuto, erroresDelRechazo } from "@/components/FormularioAuto";
import { anularLavado } from "./acciones/anular";
import { cargarAuto, cobrar, type DatosAuto } from "./acciones";
import { admitir, pedir, probar } from "./comandos";
import { YA_PARA_RETIRAR } from "./consultas";
import { SERVICIO_DETAILING } from "./detailing";
import { DIA } from "./formato";
import { vacio } from "./pruebas/locales";
import { secarYListo } from "./pruebas/listo";
import { cargarEstado } from "./servidor/comandos";
import type { Estado, Lavado } from "./tipos";

const MENSAJE = "Ese auto ya está para retirar: cobralo antes de cargarlo de nuevo.";
const datos = (cambio: Partial<DatosAuto> = {}): DatosAuto => ({
  patente: "AB123CD", telefono: "3515551234", servicio: "tradicional", local: 1, nombre: "Rita Benítez", salida: "18:00", ...cambio,
});
/** Un auto cargado y terminado (listo, sin cobrar): queda en «Para retirar». */
function paraRetirar(e: Estado, cambio: Partial<DatosAuto> = {}) {
  const r = cargarAuto(e, datos(cambio));
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  const l = r.estado.lavados.at(-1) as Lavado;
  return { e: secarYListo(r.estado, l.id), l };
}
const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("cargar una patente que ya está para retirar", () => {
  it("no entra, con la patente escrita de otra forma, y el estado no cambia", () => {
    const { e } = paraRetirar(vacio());
    expect(YA_PARA_RETIRAR).toBe(MENSAJE);
    const pedido = pedir("cargarAuto", datos({ patente: " ab-123 cd " }));
    expect(admitir(e, pedido)).toBe(MENSAJE);
    expect(probar(e, pedido)).toEqual({ ok: false, errores: { lavado: MENSAJE } });
    expect(e.lavados).toHaveLength(1);
  });
  it("también frena sin hora de salida: primero lo que está para retirar", () => {
    const { e } = paraRetirar(vacio());
    expect(admitir(e, pedir("cargarAuto", datos({ salida: "" })))).toBe(MENSAJE);
  });
  it("cobrado, anulado o en el otro local (no está en «Para retirar»), entra; terminado otro día sin cobrar, no (QA final, S1)", () => {
    const { e, l } = paraRetirar(vacio());
    expect(admitir(cobrar(e, l.id, "efectivo"), pedir("cargarAuto", datos()))).toBeNull();
    const anulado = anularLavado(e, l.id);
    if (!anulado.ok) throw new Error("no se anuló");
    expect(admitir(anulado.estado, pedir("cargarAuto", datos()))).toBeNull();
    expect(admitir(e, pedir("cargarAuto", datos({ local: 2 })))).toBeNull();
    expect(admitir({ ...e, ahora: e.ahora + DIA }, pedir("cargarAuto", datos()))).toBe(MENSAJE);
    expect(admitir(e, pedir("cargarAuto", datos({ patente: "AC456DE", telefono: "3515559999" })))).toBeNull();
  });
  it("detailing: uno de detailing listo sin cobrar frena otra carga de esa patente (detailing o lavado)", () => {
    const { e } = paraRetirar(vacio(), { servicio: SERVICIO_DETAILING, salida: "" });
    expect(admitir(e, pedir("cargarAuto", datos({ servicio: SERVICIO_DETAILING, salida: "" })))).toBe(MENSAJE);
    expect(admitir(e, pedir("cargarAuto", datos({ detailing: true })))).toBe(MENSAJE);
    expect(admitir(e, pedir("cargarAuto", datos()))).toBe(MENSAJE);
  });
});

describe("en el formulario", () => {
  const borrador = (cambio: Record<string, unknown> = {}) => {
    const nada = () => {};
    return {
      patente: "", telefono: "", servicio: null, extras: [], nota: "", nombre: "", modelo: "", salida: "", esperaEnLocal: false,
      masAbierto: false, errores: {}, conocido: undefined, ultimo: undefined, porTelefono: [], guardado: "", aMedias: "", primerCampo: "",
      escribirPatente: nada, escribirTelefono: nada, escribirNombre: nada, setModelo: nada, setSalida: nada, setEsperaEnLocal: nada,
      setServicio: nada, setExtras: nada, setNota: nada, setMasAbierto: nada, setErrores: nada, vaciar: nada, ...cambio,
    } as never;
  };
  const formulario = (e: Estado, local: 1 | 2, patente: string) =>
    texto(renderToStaticMarkup(createElement(FormularioAuto, { estado: e, hacer: () => {}, local, borrador: borrador({ patente }), alCargar: () => {} })));

  it("el error sale en la patente apenas se escribe, antes de tocar Cargar", () => {
    const { e } = paraRetirar(vacio());
    const html = renderToStaticMarkup(createElement(FormularioAuto, { estado: e, hacer: () => {}, local: 1, borrador: borrador({ patente: "ab 123 cd" }), alCargar: () => {} }));
    expect(html).toMatch(/id="error-patente"[^>]*>[^<]*Ese auto ya está para retirar/);
    expect(formulario(e, 2, "ab 123 cd")).not.toContain(MENSAJE);
    expect(formulario(e, 1, "AC 456 DE")).not.toContain(MENSAJE);
  });
  it("al tocar Cargar, el rechazo va al campo patente, no aparte", () => {
    const { e } = paraRetirar(vacio());
    expect(erroresDelRechazo(e, datos(), { lavado: MENSAJE })).toEqual({ campos: { patente: MENSAJE }, motivo: null });
  });
});

it("una segunda carga ya aceptada de una patente para retirar se sigue reaplicando", async () => {
  const base = vacio(); const h = base.ahora + 60_000;
  const id = "11111111-1111-4111-8111-111111111111";
  const otra = "44444444-4444-4444-8444-444444444444";
  const carga = { tipo: "cargarAuto", datos: datos() };
  const cmds = [
    { id, ...carga },
    { id: "22222222-2222-4222-8222-222222222222", tipo: "pasarASecado", datos: { lavadoId: id } },
    { id: "33333333-3333-4333-8333-333333333333", tipo: "marcarListo", datos: { lavadoId: id, avisar: false } },
    { id: otra, ...carga },
  ].map((c, i) => ({ ...c, seq: i + 1, hora: new Date(h + i * 60_000), local: 1, usuarioId: "u1" }));
  const { estado } = await cargarEstado({ ultimaInstantanea: async () => ({ seq: 0, estado: base }), aceptadasDesde: async () => cmds } as never);
  expect(estado.fallidas).toBeUndefined();
  expect(estado.lavados.map((l) => l.id)).toEqual([id, otra]);
});
