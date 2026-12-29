// Los clientes de la planilla se ven y se buscan antes de su primer lavado (ensayo de la instalación, 29/12).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PantallaClientes } from "@/components/PantallaClientes";
import { altaCliente } from "./acciones/alta-cliente";
import { destinatariosDelLocal } from "./acciones/promos";
import { cargarAuto } from "./acciones";
import { buscarClientes } from "./consultas";
import { vacio } from "./pruebas/locales";
import type { Estado, LocalId } from "./tipos";

const alta = (e: Estado, nombre: string, telefono: string, modelo?: string) => {
  const r = altaCliente(e, { nombre, telefono, ...(modelo ? { modelo } : {}) }, `alta-${telefono}`);
  if (!r.ok) throw new Error("alta");
  return r.estado;
};
const importados = () => alta(alta(vacio(), "Rita Paz", "3516120000", "Ford Ka 953"), "Beto", "3516120001");
const nombres = (e: Estado, local: LocalId, texto = "") => buscarClientes(e, local, texto).map((c) => c.nombre);

describe("clientes importados", () => {
  it("sin lavados en ningún local, están en los dos; se buscan por nombre, teléfono y modelo", () => {
    const e = importados();
    for (const local of [1, 2] as const) expect(nombres(e, local)).toEqual(["Rita Paz", "Beto"]);
    expect([nombres(e, 1, "rita"), nombres(e, 1, "6120001"), nombres(e, 1, "ford ka")]).toEqual([["Rita Paz"], ["Beto"], ["Rita Paz"]]);
  });
  it("con su primer lavado pasan a ser de ese local, como cualquiera", () => {
    const r = cargarAuto(importados(), { patente: "AB123CD", telefono: "3516120000", servicio: "tradicional", local: 1, salida: "18:00" });
    if (!r.ok) throw new Error("carga");
    expect(r.estado.clientes).toHaveLength(2);
    expect([nombres(r.estado, 1), nombres(r.estado, 2)]).toEqual([["Rita Paz", "Beto"], ["Beto"]]);
  });
  it("la pantalla los lista, con el auto como lo anotaba la planilla", () => {
    const h = renderToStaticMarkup(createElement(PantallaClientes, { estado: importados(), local: 1, hacer: () => {} }));
    expect(h).toContain("Rita Paz");
    expect(h).toContain("Ford Ka 953");
    expect(h).not.toContain("Todavía no hay clientes");
  });
  it("las promos siguen yendo solo a quienes ya vinieron a ese local", () => {
    expect(destinatariosDelLocal(importados(), 1)).toEqual([]);
  });
});
