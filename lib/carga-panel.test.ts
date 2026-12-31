// La carga en un solo panel y la tarjeta con a quién se le entrega el auto (odd/tasks/cola-y-carga.md, S3 y S5).
import { readFileSync } from "node:fs";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FormularioAuto } from "@/components/FormularioAuto";
import { HojaCarga } from "@/components/HojaCarga";
import { ListaSalidas } from "@/components/ListaSalidas";
import { PantallaDetailing } from "@/components/PantallaDetailing";
import { PantallaMostrador } from "@/components/PantallaMostrador";
import { TarjetaDelAuto } from "@/components/TarjetaDelAuto";
import { useBorradorAuto } from "@/components/usarBorradorAuto";
import { cargarAuto, type DatosAuto } from "./acciones";
import { vacio } from "./pruebas/locales";
import { telefonoLegible } from "./telefono";
import type { Estado, Lavado } from "./tipos";

const nada = () => {};
const html = <P extends object>(C: ComponentType<P>, props: P) => renderToStaticMarkup(createElement(C, props));
const texto = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

describe("S3: cargar en un solo panel", () => {
  const estado = vacio();
  const Carga = () => FormularioAuto({ estado, hacer: nada, local: 1, borrador: useBorradorAuto(estado), alCargar: nada });
  const h = html(Carga, {});
  it("los adicionales y la nota están a la vista desde el principio", () => {
    expect(h).toContain('id="campo-nota"');
    expect(h.match(/name="adicionales"/g)).toHaveLength(4);
    expect(h).not.toContain("Agregar adicional");
  });
  it("primero los datos, la hora y la nota; después el servicio y los adicionales", () => {
    const orden = ["Patente", "WhatsApp", "Nombre", "Modelo", "Hora de retiro", "Nota", "Servicio", "Adicionales"].map((x) => texto(h).indexOf(x));
    expect(orden.every((x) => x >= 0)).toBe(true);
    expect(orden).toEqual(orden.toSorted((a, b) => a - b));
  });
  it("en la computadora, dos columnas y las opciones de a tres; en el celular, una", () => {
    expect(h).toMatch(/lg:grid-cols-\[[^\]]+\]/);
    expect(h.match(/class="grid grid-cols-2 [^"]*lg:grid-cols-3/g)).toHaveLength(2);
  });
  it("lo oculto de cada opción queda dentro de ella: suelto, en el celular corría la hoja entera", () => {
    const opciones = [...h.matchAll(/<label[^>]*class="([^"]*)"[^>]*><input[^>]*class="sr-only"/g)].map((m) => m[1].split(" "));
    expect(opciones.length).toBeGreaterThan(8);
    expect(opciones.every((c) => c.includes("relative"))).toBe(true);
  });
  it("solo la hoja de cargar es ancha", () => {
    const ancho = (props: object) => /class="([^"]*)"/.exec(html(HojaCarga, { abierta: true, cerrar: nada, primerCampo: "x", children: null, ...props }))![1].split(" ").filter((c) => c.startsWith("lg:w-"));
    expect(ancho({})).toEqual(["lg:w-[30rem]"]);
    expect(ancho({ ancha: true })).toEqual(["lg:w-[58.75rem]"]);
    for (const P of [PantallaMostrador, PantallaDetailing]) {
      const anchos = [...html(P, { estado, hacer: nada, local: 1 }).matchAll(/lg:w-\[([\d.]+)rem\]/g)].map((m) => m[1]);
      expect(anchos).toEqual(["58.75", "30"]);
    }
    expect(readFileSync("components/PantallaCaja.tsx", "utf8")).not.toContain("ancha");
  });
});

describe("S5: la tarjeta y «Por hora» dicen a quién se le entrega", () => {
  const cargado = (cambio: Partial<DatosAuto> = {}) => {
    const r = cargarAuto(vacio(), { patente: "AB123CD", telefono: "3515550142", servicio: "tradicional", local: 1, nombre: "Lucía Ferreyra", modelo: "Cronos", nota: "No tocar el baúl", salida: "18:00", ...cambio });
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    return { estado: r.estado, lavado: r.estado.lavados[0] as Lavado };
  };
  const vistas = ({ estado, lavado }: { estado: Estado; lavado: Lavado }) => [
    html(TarjetaDelAuto, { lavado, estado, hacer: nada, abrir: nada }),
    html(ListaSalidas, { estado, local: 1, hacer: nada, abrir: nada }),
  ];
  it("patente, nombre, teléfono, modelo, trabajo y nota, en ese orden", () => {
    for (const h of vistas(cargado())) {
      const orden = ["AB 123 CD", "Lucía Ferreyra", "351 555 0142", "Cronos", "Tradicional", "No tocar el baúl"].map((x) => texto(h).indexOf(x));
      expect(orden.every((x) => x >= 0)).toBe(true);
      expect(orden).toEqual(orden.toSorted((a, b) => a - b));
    }
  });
  it("sin nombre no queda un renglón vacío, y el teléfono sigue", () => {
    const { estado, lavado } = cargado();
    const sin = { ...estado, clientes: estado.clientes.map((c) => ({ ...c, nombre: null })) };
    for (const h of vistas({ estado: sin, lavado })) {
      expect(h).not.toMatch(/<(span|p)[^>]*class="block[^"]*"[^>]*><\/\1>/);
      expect(texto(h)).toContain("351 555 0142");
      expect(texto(h)).not.toContain("null");
    }
  });
  it("el teléfono se lee de a partes", () => {
    expect([telefonoLegible("3515550142"), telefonoLegible("1145550142"), telefonoLegible("123")]).toEqual(["351 555 0142", "11 4555 0142", "123"]);
    // Las de cuatro cifras: Carlos Paz es 3541.
    expect([telefonoLegible("3541550142"), telefonoLegible("2215550142")]).toEqual(["3541 55 0142", "221 555 0142"]);
  });
});
