import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PantallaAjustes } from "@/components/PantallaAjustes";
import { puedeVer, seccionesDelMenu, vistaQueVe } from "./acceso";
import { intentar, type Comando, type TipoComando } from "./comandos";
import { vacio } from "./pruebas/locales";
import { DE_OTRO_LOCAL, SOLO_EL_DUENO, autorizar } from "./servidor/permisos";
import type { LocalId } from "./tipos";

/** Tomás, 30/12: «Ajustes también habilitar para el de encargado. MENOS LOS DE FINANZAS TODOS». Usuarios, no: desde ahí entraría como el dueño. */
const e = vacio();
const comando = (tipo: TipoComando, datos: object, local: LocalId = 1) => ({ id: "c1", tipo, datos, hora: e.ahora, local }) as Comando;
const DE_SU_LOCAL: [TipoComando, object][] = [
  ["nombrarLocal", { nombre: "Alvear" }],
  ["crearServicio", { datos: { nombre: "Motos", descripcion: "", precio: "18000" } }],
  ["editarServicio", { servicio: "premium", datos: { precio: "60000", minutos: "70" } }],
  ["ofrecerServicio", { servicio: "premium", ofrecer: false }],
  ["crearAdicional", { datos: { nombre: "Llantas", precio: "5000" } }],
  ["editarAdicional", { extra: e.locales[1].catalogo.extras[0].id, datos: { precio: "9000" } }],
  ["ofrecerAdicional", { extra: e.locales[1].catalogo.extras[0].id, ofrecer: false }],
  ["moverServicio", { servicio: "premium", despuesDe: null }],
  ["moverAdicional", { extra: e.locales[1].catalogo.extras[1].id, despuesDe: null }],
  ["editarHorario", { datos: { lugares: "4" } }],
  ["editarMinutosSecado", { minutos: "25" }],
  ["editarAvisoListo", { texto: "Listo {patente}" }],
  ["editarDiasCera", { texto: "45" }],
];

describe("el encargado en Ajustes", () => {
  it("ve Ajustes y sigue sin ver Finanzas", () => {
    for (const rol of [1, 2] as const) {
      expect(puedeVer(rol, "ajustes")).toBe(true);
      expect(vistaQueVe(rol, "ajustes")).toBe("ajustes");
      expect(puedeVer(rol, "finanzas")).toBe(false);
      expect(vistaQueVe(rol, "finanzas")).toBe("mostrador");
      expect(seccionesDelMenu(rol)).toEqual(["mostrador", "detailing", "avisos", "clientes", "caja", "ajustes"]);
    }
  });
  it("todas las pestañas menos Usuarios; el dueño y el desarrollador, todas", () => {
    const pestanas = (rol: 1 | "dueno" | "desarrollador") =>
      renderToStaticMarkup(createElement(PantallaAjustes, { estado: e, local: 1, rol, hacer: () => {}, cambiarClave: () => {}, limpiarNovedad: () => {} }));
    for (const t of ["Servicios", "Adicionales", "Local", "Cuentas", "Mensajes", "Seguimiento"]) expect(pestanas(1)).toContain(`>${t}<`);
    expect(pestanas(1)).not.toContain(">Usuarios<");
    for (const rol of ["dueno", "desarrollador"] as const) expect(pestanas(rol)).toContain(">Usuarios<");
  });
  it.each(DE_SU_LOCAL)("%s: en su local sí, en el otro no", (tipo, datos) => {
    const suyo = comando(tipo, { local: 1, ...datos });
    expect(autorizar(1, e, suyo)).toBeNull();
    expect(intentar(e, suyo).ok).toBe(true);
    expect(autorizar(1, e, comando(tipo, { local: 2, ...datos }, 2))).toBe(DE_OTRO_LOCAL);
    expect(autorizar(2, e, suyo)).toBe(DE_OTRO_LOCAL);
  });
  it("lo de los dos locales: el nombre del negocio y las cuentas", () => {
    expect(autorizar(1, e, comando("editarNegocio", { texto: "Lavadero Sierras" }))).toBeNull();
    expect(autorizar(1, e, comando("agregarCuenta", { nombre: "Naranja X" }))).toBeNull();
  });
  it("lo que sigue siendo del dueño: los gastos de los dos locales y el alta de clientes de la planilla", () => {
    const gasto = { local: "ambos", concepto: "Contador", monto: "1000", medio: "efectivo", categoria: "otro", tipo: "fijo" };
    expect(autorizar(1, e, comando("cargarGasto", gasto))).toBe(SOLO_EL_DUENO);
    expect(autorizar(1, e, comando("altaCliente", { nombre: "Ana", telefono: "3515550009" }))).toBe(SOLO_EL_DUENO);
  });
});
