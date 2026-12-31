// Sueldos en Caja (odd/tasks/sueldos.md): lo que se ve en Caja, en papel y en Finanzas.
import { createElement, type ComponentType, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CabeceraCaja, EfectivoEnCaja } from "@/components/CabeceraCaja";
import { Fichas } from "@/components/Fichas";
import { FilaGasto } from "@/components/FilaGasto";
import { FilaSueldo } from "@/components/FilaSueldo";
import { FormularioSueldo } from "@/components/FormularioSueldo";
import { ContenidoFinanzas } from "@/components/HojaFinanzas";
import { ContenidoCaja } from "@/components/HojaImpresion";
import { MovimientosDeHoy } from "@/components/MovimientosDeHoy";
import { PantallaCaja } from "@/components/PantallaCaja";
import { PantallaFinanzas } from "@/components/PantallaFinanzas";
import { intentar, type Comando } from "./comandos";
import { hojaDeCaja } from "./imprimir-caja";
import { hojaDeFinanzas } from "./imprimir-finanzas";
import { a, diaSinContar } from "./pruebas/dia-armado";
import { buscarNodo, hayBoton, nodos, tocar, usar } from "./pruebas/tocar";
import type { Estado, Rol } from "./tipos";

afterEach(() => vi.unstubAllGlobals());
const nada = () => {};
const html = <P extends object>(C: ComponentType<P>, props: P) => renderToStaticMarkup(createElement(C, props));
const texto = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

function conSueldo(base = diaSinContar(), datos: object = {}): Estado {
  const r = intentar(base, { id: "s1", tipo: "pagarSueldo", datos: { local: 1, empleado: "Nahuel", pago: "semana", monto: "15000", detalle: "44 horas", medio: "efectivo", ...datos }, hora: a(19), local: 1 } as Comando);
  if (!r.ok) throw new Error(r.motivo);
  return { ...r.estado, ahora: a(20) };
}

describe("Caja", () => {
  it("«Pagar sueldo» va al lado de «Cargar gasto» para todos los que ven Caja", () => {
    for (const rol of [1, "dueno"] as Rol[]) {
      expect(texto(html(PantallaCaja, { estado: diaSinContar(), local: 1 as const, rol, hacer: nada }))).toContain("Cargar gasto Pagar sueldo");
    }
    const pagarSueldo = vi.fn();
    tocar(CabeceraCaja({ cargarGasto: nada, pagarSueldo }), "Pagar sueldo");
    expect(pagarSueldo).toHaveBeenCalledTimes(1);
  });

  it("arriba, los sueldos con su total aparte del de gastos", () => {
    expect(texto(html(EfectivoEnCaja, { estado: conSueldo(), local: 1, contar: nada, verCobrado: nada }))).toContain("$37.000 Contar la caja Cobrado $150.000 Gastos $28.000 Sueldos $15.000");
  });

  const lista = (e: Estado, rol: Rol = 1) => ({ estado: e, local: 1 as const, rol, hacer: vi.fn(), editar: vi.fn() });
  const filas = (x: ReactNode) => [FilaGasto, FilaSueldo].map((F) => nodos(x).filter((n) => n.type === F).length);
  it("en Movimientos tienen su filtro, que aparece solo si hay sueldos", () => {
    expect(filas(usar(MovimientosDeHoy, lista(conSueldo())))).toEqual([3, 1]);
    expect(filas(usar(MovimientosDeHoy, lista(conSueldo()), (x) => tocar(x, "Sueldos")))).toEqual([0, 1]);
    expect(filas(usar(MovimientosDeHoy, lista(conSueldo()), (x) => tocar(x, "Gastos")))).toEqual([3, 0]);
    expect(hayBoton(usar(MovimientosDeHoy, lista(diaSinContar())), "Sueldos")).toBe(false);
  });

  it("si se anula el último sueldo con su filtro puesto, se vuelven a ver todos", () => {
    const props = lista(conSueldo());
    const x = usar(MovimientosDeHoy, props, (y) => { tocar(y, "Sueldos"); props.estado = diaSinContar(); });
    expect(filas(x)).toEqual([3, 0]);
  });

  it("la fila dice el empleado, qué se le pagó y con qué; se edita y se anula", () => {
    const props = lista(conSueldo());
    const h = html(MovimientosDeHoy, props);
    expect(texto(h)).toMatch(/Nahuel Sueldo, semana, 44 horas Efectivo −\$15\.000/);
    expect(h).toContain("Opciones de Nahuel");
    const fila = buscarNodo(usar(MovimientosDeHoy, props), (n) => n.type === FilaSueldo).props as unknown as Parameters<typeof FilaSueldo>[0];
    fila.editar();
    expect(props.editar.mock.calls[0][0]).toMatchObject({ id: "s1" });
    fila.anular();
    expect(props.hacer).toHaveBeenCalledWith({ tipo: "anularGasto", datos: { gastoId: "s1" } }, { texto: "Sueldo anulado: Nahuel, $15.000." });
  });
});

describe("la hoja «Pagar sueldo»", () => {
  const cambiar = (id: string, value: string) => (x: ReactNode) => (buscarNodo(x, (n) => n.props.id === id).props.onChange as (ev: unknown) => void)({ target: { value } });
  const elegir = (nombre: string, v: string) => (x: ReactNode) => (buscarNodo(x, (n) => n.type === Fichas && n.props.nombre === nombre).props.alCambiar as (v: string) => void)(v);
  const enviar = (x: ReactNode) => (buscarNodo(x, (n) => n.type === "form").props.onSubmit as (ev: unknown) => void)({ preventDefault: nada });
  const base = (estado: Estado, editando: Parameters<typeof FormularioSueldo>[0]["editando"] = null) => ({ estado, local: 1 as const, hacer: vi.fn(), editando, alTerminar: vi.fn() });

  it("pide empleado, qué le pagás, cuánto, detalle y con qué; solo efectivo o transferencia", () => {
    const h = html(FormularioSueldo, base(conSueldo()));
    expect(texto(h)).toMatch(/Empleado .*Qué le pagás Día Semana Horas extra Adelanto Cuánto Detalle \(opcional\) Pagado con Efectivo Transferencia Pagar sueldo/);
    expect(texto(h)).not.toMatch(/Crédito|Débito/);
    expect(h).toMatch(/<datalist[^>]*><option value="Nahuel">/);
  });

  it("al escribir un empleado con pagos en la semana, el total y cada pago con su día; si no, nada", () => {
    expect(texto(renderToStaticMarkup(usar(FormularioSueldo, base(conSueldo()), cambiar("campo-empleado", " nahuel"))))).toContain("Ya cobró esta semana $15.000 Martes, semana, 44 horas $15.000");
    expect(texto(renderToStaticMarkup(usar(FormularioSueldo, base(conSueldo()), cambiar("campo-empleado", "Brian"))))).not.toContain("Ya cobró");
  });

  it("los pagos de la semana van por su hora, aunque uno llegue tarde de un equipo sin internet", () => {
    const e = conSueldo();
    const tarde = { ...e, gastos: [...e.gastos, { ...e.gastos.find((g) => g.id === "s1")!, id: "s2", monto: 7000, hora: a(9) }] };
    expect(texto(renderToStaticMarkup(usar(FormularioSueldo, base(tarde), cambiar("campo-empleado", "Nahuel"))))).toMatch(/\$22\.000 .*\$7\.000 .*\$15\.000/);
  });

  it("paga con lo elegido, avisa si salió de la caja y cierra", () => {
    const props = base(conSueldo());
    usar(FormularioSueldo, props, cambiar("campo-empleado", "NAHUEL "), elegir("pago-sueldo", "extra"), cambiar("campo-monto-sueldo", "6.000"), cambiar("campo-detalle", "3 horas"), enviar);
    expect(props.hacer.mock.calls).toEqual([[
      { tipo: "pagarSueldo", datos: { local: 1, empleado: "Nahuel", pago: "extra", monto: "6.000", detalle: "3 horas", medio: "efectivo" } },
      { texto: "Sueldo de Nahuel: $6.000 salieron de la caja." },
    ]]);
    expect(props.alTerminar).toHaveBeenCalledTimes(1);
    const otro = base(diaSinContar());
    usar(FormularioSueldo, otro, cambiar("campo-empleado", "Brian"), cambiar("campo-monto-sueldo", "6000"), elegir("medio-sueldo", "transferencia"), enviar);
    expect(otro.hacer.mock.calls[0][1]).toEqual({ texto: "Sueldo de Brian: $6.000 por transferencia." });
  });

  it("sin empleado o sin monto no paga, dice por qué y lleva el cursor ahí", () => {
    const focus = vi.fn();
    const getElementById = vi.fn(() => ({ focus }));
    vi.stubGlobal("document", { getElementById });
    const props = base(diaSinContar());
    expect(texto(renderToStaticMarkup(usar(FormularioSueldo, props, enviar)))).toContain("Poné a quién le pagás.");
    expect(getElementById).toHaveBeenLastCalledWith("campo-empleado");
    expect(texto(renderToStaticMarkup(usar(FormularioSueldo, props, cambiar("campo-empleado", "Brian"), enviar)))).toContain("Poné el monto en pesos, por ejemplo 12.500.");
    expect(getElementById).toHaveBeenLastCalledWith("campo-monto-sueldo");
    expect(props.hacer).not.toHaveBeenCalled();
    expect(props.alTerminar).not.toHaveBeenCalled();
  });

  it("al corregir trae lo cargado, no se cuenta a sí mismo en la semana y guarda", () => {
    const e = conSueldo();
    const sueldo = e.gastos.find((g) => g.id === "s1") as NonNullable<Parameters<typeof FormularioSueldo>[0]["editando"]>;
    const props = base(e, sueldo);
    const h = html(FormularioSueldo, props);
    expect(h).toContain('value="Nahuel"');
    expect(texto(h)).toContain("Guardar cambios");
    expect(texto(h)).not.toContain("Ya cobró");
    usar(FormularioSueldo, props, cambiar("campo-monto-sueldo", "16000"), enviar);
    expect(props.hacer.mock.calls).toEqual([[
      { tipo: "editarSueldo", datos: { sueldoId: "s1", datos: { empleado: "Nahuel", pago: "semana", monto: "16000", detalle: "44 horas", medio: "efectivo" } } },
      { texto: "Sueldo corregido: Nahuel, $16.000." },
    ]]);
  });

  it("al corregir dice cuánto queda en la caja, sin descontarlo dos veces", () => {
    const e = conSueldo();
    const sueldo = e.gastos.find((g) => g.id === "s1") as NonNullable<Parameters<typeof FormularioSueldo>[0]["editando"]>;
    expect(html(FormularioSueldo, base(e, sueldo))).toContain('title="Sale de la caja: quedan $37.000 en efectivo."');
    expect(renderToStaticMarkup(usar(FormularioSueldo, base(e, sueldo), cambiar("campo-monto-sueldo", "16000")))).toContain('title="Sale de la caja: quedan $36.000 en efectivo."');
  });

  it("si se anuló en otro equipo mientras se corregía, lo dice y no guarda", () => {
    vi.stubGlobal("document", { getElementById: () => null });
    const sueldo = conSueldo().gastos.find((g) => g.id === "s1") as NonNullable<Parameters<typeof FormularioSueldo>[0]["editando"]>;
    const props = base(diaSinContar(), sueldo);
    expect(texto(renderToStaticMarkup(usar(FormularioSueldo, props, enviar)))).toContain("Este sueldo se anuló en otro equipo.");
    expect(props.hacer).not.toHaveBeenCalled();
    expect(props.alTerminar).not.toHaveBeenCalled();
  });

  it("las fichas encierran su radio invisible: en el celular la hoja no se corre", () => {
    const h = html(Fichas<string>, { nombre: "x", valor: "a", alCambiar: nada, opciones: ["a", "b"], texto: (v: string) => v });
    expect(h.match(/<label class="[^"]*\brelative\b/g)).toHaveLength(2);
  });
});

describe("en papel y en Finanzas, un renglón propio", () => {
  it("la hoja de la caja", () => {
    const t = texto(html(ContenidoCaja, { hoja: hojaDeCaja(conSueldo(), 1) }));
    expect(t).toContain("Gastos del día $28.000 Costos fijos $0 Sueldos $15.000");
    expect(t).toContain("Esperado en caja $37.000");
  });
  it("la hoja de Finanzas y la pantalla", () => {
    const papel = texto(html(ContenidoFinanzas, { hoja: hojaDeFinanzas(conSueldo(), 1, "hoy") }));
    expect(papel).toMatch(/Total de gastos .*\$28\.000 Total de sueldos \$15\.000/);
    const pantalla = html(PantallaFinanzas, { estado: conSueldo(), local: 1 });
    expect(texto(pantalla)).toContain("Sueldos $15.000");
    expect(pantalla).toContain("Ingresos menos los gastos y los sueldos cargados.");
  });
});
