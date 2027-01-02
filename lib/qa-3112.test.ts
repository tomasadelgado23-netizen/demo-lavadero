// Arreglos de la revisión completa (odd/tasks/qa-3112.md): S1, S2, S4, S5 y los textos de S3.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CambiarServicio } from "@/components/AccionesDelAuto";
import { DetalleDelAuto } from "@/components/DetalleDelAuto";
import { FichaCliente } from "@/components/FichaCliente";
import { FormularioAuto } from "@/components/FormularioAuto";
import { FilaDelAuto, TarjetaDelAuto } from "@/components/TarjetaDelAuto";
import { useBorradorAuto } from "@/components/usarBorradorAuto";
import { cargarAuto, cobrar, marcarListo, nombrarLocal, ofrecerAdicional, ofrecerServicio, pasarALavado, pasarASecado, type DatosAuto } from "./acciones";
import { cambiarServicio } from "./acciones/cambiar-servicio";
import type { Comando } from "./comandos";
import { SERVICIO_DETAILING } from "./detailing";
import { horasRapidas, listoDe, puedeEstar } from "./estimacion";
import { MINUTO, hora, inicioDelDia } from "./formato";
import { vacio } from "./pruebas/locales";
import { boton, hayBoton, usar } from "./pruebas/tocar";
import { textoDeRechazos } from "./rechazos";
import { enlaceDeDemora, horaDeSalida } from "./tablero";
import type { Estado, LocalId } from "./tipos";

const nada = () => {};
const a = (e: Estado, h: number, m = 0): Estado => ({ ...e, ahora: inicioDelDia(e.ahora) + (h * 60 + m) * MINUTO });
const base = () => a(vacio(), 10);
const datos = (cambio: Partial<DatosAuto> = {}): DatosAuto => ({ patente: "CA111AA", telefono: "3516120000", servicio: "tradicional", local: 1, nombre: "Rita", salida: "18:00", colaManual: true, ...cambio });
const bien = <T,>(r: { ok: true; estado: T } | { ok: false; errores: unknown }): T => {
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
};
const con = (e: Estado, cambio: Partial<DatosAuto> = {}, id?: string) => bien(cargarAuto(e, datos(cambio), id));
const lugares = (e: Estado, local: LocalId, n: number): Estado => ({ ...e, locales: { ...e.locales, [local]: { ...e.locales[local], lugares: n } } });
const texto = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

describe("S1: la patente que quedó en espera en el otro local", () => {
  const detailingLleno = () => con(base(), { local: 2, servicio: SERVICIO_DETAILING, patente: "CB222BB", telefono: "3516120009" });
  it.each<[string, () => Estado]>([
    ["en la cola manual", () => con(base(), { local: 2 })],
    ["esperando lugar", () => con(lugares(base(), 2, 0), { local: 2, colaManual: false })],
    ["esperando Detailing", () => con(detailingLleno(), { local: 2, servicio: SERVICIO_DETAILING })],
  ])("%s: entra, y el del otro local pasa a anulados con el motivo", (_, armar) => {
    const antes = bien(nombrarLocal(armar(), 1, "Alvear"));
    const viejo = antes.lavados.at(-1)!;
    expect(viejo.esperando).toBe(true);
    const e = con(antes, {}, "nuevo");
    expect(e.lavados.filter((l) => l.patente === "CA111AA").map((l) => l.id)).toEqual(["nuevo"]);
    expect(e.anulados).toEqual([{ ...viejo, anulado: { hora: antes.ahora, motivo: "Se cargó en Alvear" } }]);
  });
  it.each<[string, () => Estado]>([
    ["lavando", () => { const e = con(base(), { local: 2 }); return pasarALavado(e, e.lavados[0].id); }],
    ["secando", () => { const e = con(base(), { local: 2 }); return pasarASecado(pasarALavado(e, e.lavados[0].id), e.lavados[0].id); }],
    ["en detailing empezado", () => con(base(), { local: 2, servicio: SERVICIO_DETAILING })],
  ])("si ahí está %s, se rechaza como siempre", (_, armar) => {
    expect(cargarAuto(armar(), datos())).toEqual({ ok: false, errores: { patente: "Ese auto ya está adentro, en Local 2." } });
  });
  it("en el mismo local, en espera, también se rechaza; y si la carga tiene un error, no toca el del otro", () => {
    expect(cargarAuto(con(base()), datos())).toEqual({ ok: false, errores: { patente: "Ese auto ya está adentro, en Local 1." } });
    expect(cargarAuto(con(base(), { local: 2 }), datos({ servicio: null }))).toEqual({ ok: false, errores: { servicio: "Elegí un servicio." } });
  });
});

describe("S2: la hora sugerida, con 15 minutos de margen", () => {
  it("«Puede estar» y las rápidas: 10:00 + 30 + 15 de secado + 15; llega hasta las 10:15 y no cambia la cuenta", () => {
    const e = base();
    expect(hora(puedeEstar(e, 1, "tradicional"))).toBe("11:00");
    expect(horasRapidas(puedeEstar(e, 1, "tradicional")).map(hora)).toEqual(["12:00", "13:00"]);
    const cargado = con(e, { salida: "11:00", esperaEnLocal: true });
    const [l] = cargado.lavados;
    expect(hora(listoDe(cargado, l)!)).toBe("10:45");
    expect(horaDeSalida(a(cargado, 10, 15), l)?.semaforo).toBe("sale");
    expect(horaDeSalida(a(cargado, 10, 16), l)?.semaforo).toBe("noLlega");
  });
  const formulario = (e: Estado) => {
    const Prueba = () => {
      const b = useBorradorAuto(e, "tradicional");
      return createElement(FormularioAuto, { estado: e, hacer: nada, local: 1, borrador: b, alCargar: nada });
    };
    return texto(renderToStaticMarkup(createElement(Prueba)));
  };
  it("cerca de medianoche, el margen no dice que no llega si llega", () => {
    const justo = a(vacio(), 23, 5); // listo 23:50
    expect(hora(puedeEstar(justo, 1, "tradicional"))).toBe("23:59");
    expect(formulario(justo)).not.toContain("no llega antes de medianoche");
    expect(formulario(a(vacio(), 23, 15))).toContain("Hoy no llega antes de medianoche: la sugerencia queda en 23:59.");
  });
  it("«Cambiar servicio» de Detailing al lavado sugiere la misma hora", () => {
    const e = con(base(), { servicio: SERVICIO_DETAILING, salida: "" });
    const arbol = usar(CambiarServicio, { lavado: e.lavados[0], estado: e, hacer: nada, cerrar: nada }, (x) => (boton(x, "Tradicional").props.onClick as () => void)());
    expect(renderToStaticMarkup(arbol)).toContain("Puede estar 11:00");
  });
  it("al que espera en el local no se le ofrece el WhatsApp de demora, aunque la hora esté en rojo", () => {
    const armar = (esperaEnLocal: boolean) => {
      const e = con(base(), { salida: "10:15", ...(esperaEnLocal ? { esperaEnLocal } : {}) });
      const props = { lavado: e.lavados[0], estado: e, hacer: nada, abrir: nada };
      expect(horaDeSalida(e, e.lavados[0])?.semaforo).toBe("noLlega");
      const html = [renderToStaticMarkup(createElement(TarjetaDelAuto, props)), renderToStaticMarkup(createElement(FilaDelAuto, props)), renderToStaticMarkup(createElement(DetalleDelAuto, { ...props, ir: nada }))];
      expect(html.every((h) => h.includes("text-error"))).toBe(true);
      return { enlace: enlaceDeDemora(e, e.lavados[0]), avisa: html.map((h) => h.includes("Avisar por WhatsApp")) };
    };
    expect(armar(true)).toEqual({ enlace: null, avisa: [false, false, false] });
    expect(armar(false)).toEqual({ enlace: expect.stringContaining("whatsapp.com"), avisa: [true, true, true] });
  });
});

describe("S3: lo que no se guardó, con la plata primero", () => {
  const rechazo = (id: string, tipo: string, d: object, motivo = "Ya no corresponde.") => ({ comando: { id, tipo, datos: d, hora: base().ahora, local: 1 } as unknown as Comando, motivo });
  it("un cobro dice el auto, el monto y el medio", () => {
    const e = con(base());
    const id = e.lavados[0].id;
    expect(textoDeRechazos([rechazo("r", "cobrar", { lavadoId: id, medio: "efectivo", importe: 31000 }, "Motivo.")], e)).toBe("No se guardó 1 cambio. Cobro de CA111AA, $31.000 en efectivo. Motivo.");
    expect(textoDeRechazos([rechazo("r", "cobrar", { lavadoId: id, medio: "transferencia" }, "Motivo.")], e)).toContain("Cobro de CA111AA, $30.000 por transferencia.");
  });
  it("el caso del informe: la carga rechazada arrastra su cobro, y el monto sale de lo cargado", () => {
    const carga = (id: string, patente: string, d = {}) => rechazo(id, "cargarAuto", { ...datos({ patente }), ...d });
    const rs = [
      carga("a", "DC333CC", { importe: 31000 }), rechazo("a1", "pasarALavado", { lavadoId: "a" }), rechazo("a2", "cobrar", { lavadoId: "a", medio: "efectivo" }),
      carga("b", "DA111AA"), carga("c", "DB222BB"),
    ];
    expect(textoDeRechazos(rs, base())).toBe("No se guardaron 5 cambios. Cobro de DC333CC, $31.000 en efectivo. También: DC333CC, DA111AA y DB222BB. Ya no corresponde.");
    // Sin precio a mano, el de lista; si también se le cambió el servicio, el del nuevo.
    const cobro = rechazo("b1", "cobrar", { lavadoId: "b", medio: "debito" });
    expect(textoDeRechazos([rs[3], cobro], base())).toContain("Cobro de DA111AA, $30.000 con débito.");
    const cambio = rechazo("b2", "cambiarServicio", { lavadoId: "b", servicio: "premium", extras: ["motor"] });
    expect(textoDeRechazos([rs[3], cambio, cobro], base())).toContain("Cobro de DA111AA, $78.000 con débito.");
  });
  it("gastos y sueldos, también al corregirlos o anularlos; con muchos, los primeros y cuántos más", () => {
    const gasto = { local: 1, concepto: "Hielo", monto: "$ 5.000", medio: "efectivo", categoria: "otro" };
    const rs = [
      rechazo("1", "editarHorario", { local: 1 }),
      rechazo("2", "cargarGasto", gasto),
      rechazo("3", "pagarSueldo", { local: 1, empleado: "Brian", pago: "dia", monto: "20.000", medio: "transferencia" }),
      rechazo("4", "editarGasto", { gastoId: "2", datos: { ...gasto, monto: "6.000" } }),
      rechazo("5", "anularGasto", { gastoId: "2" }),
      rechazo("6", "cargarGasto", gasto, "Otro."),
    ];
    expect(textoDeRechazos(rs, base())).toBe("No se guardaron 6 cambios. Gasto Hielo, $5.000 en efectivo. Sueldo de Brian, $20.000 por transferencia. Corrección del gasto Hielo, $6.000 en efectivo. Y 2 cobros, gastos o sueldos más. También: el horario.");
    expect(textoDeRechazos([rs[1], rs[4]], base())).toContain("Anulación del gasto Hielo, $5.000 en efectivo.");
    const e = con(base());
    const cobrado = cobrar(marcarListo(pasarASecado(pasarALavado(e, e.lavados[0].id), e.lavados[0].id), e.lavados[0].id, false, "x"), e.lavados[0].id, "efectivo");
    expect(textoDeRechazos([rechazo("d", "deshacerCobro", { lavadoId: e.lavados[0].id })], cobrado)).toContain("Anulación del cobro de CA111AA, $30.000 en efectivo.");
  });
});

describe("S4: la ficha del cliente dice la etapa real", () => {
  const ficha = (e: Estado) => texto(renderToStaticMarkup(createElement(FichaCliente, { estado: e, local: 1, hacer: nada, cliente: e.clientes[0], volver: nada })));
  it("En espera, Lavando, Secado, En detailing, Sin cobrar y el medio", () => {
    const espera = con(base());
    const { id } = espera.lavados[0];
    const lavando = pasarALavado(espera, id);
    const secado = pasarASecado(lavando, id);
    const listo = marcarListo(secado, id, false, "x");
    const todas = { "En espera": espera, Lavando: lavando, Secado: secado, "Sin cobrar": listo, Efectivo: cobrar(listo, id, "efectivo"), "En detailing": con(base(), { servicio: SERVICIO_DETAILING }) };
    for (const [dice, e] of Object.entries(todas)) {
      expect(ficha(e)).toContain(`${dice} $`);
      if (dice !== "Lavando") expect(ficha(e)).not.toContain("Lavando");
    }
    const primero = con(base(), { servicio: SERVICIO_DETAILING, patente: "CB222BB", telefono: "3516120009" });
    const enCola = con(primero, { servicio: SERVICIO_DETAILING });
    expect(ficha({ ...enCola, clientes: enCola.clientes.slice(1) })).toContain("En espera $");
  });
});

describe("S5: un auto con algo que ya no se ofrece", () => {
  const armar = () => {
    let e = con(base(), { servicio: "intermedio", extras: ["motor"] });
    for (const s of ["intermedio", "premium"]) e = bien(ofrecerServicio(e, 1, s, false));
    for (const x of ["motor", "optica"]) e = bien(ofrecerAdicional(e, 1, x, false));
    return { e, id: e.lavados[0].id };
  };
  it("cambian los adicionales dejando el servicio y el adicional que tenía; a otro que no se ofrece, no", () => {
    const { e, id } = armar();
    expect(bien(cambiarServicio(e, id, "intermedio", ["motor", "chasis"])).lavados[0]).toMatchObject({ servicio: "intermedio", extras: ["motor", "chasis"], importe: 81000 });
    expect(bien(cambiarServicio(e, id, "tradicional", ["motor"])).lavados[0]).toMatchObject({ servicio: "tradicional", extras: ["motor"] });
    expect(cambiarServicio(e, id, "premium", [])).toEqual({ ok: false, errores: { servicio: "Ese servicio no se ofrece en Local 1." } });
    expect(cambiarServicio(e, id, "intermedio", ["optica"])).toEqual({ ok: false, errores: { extras: "Ese adicional no se ofrece en Local 1." } });
  });
  it("el formulario los muestra elegidos, dice que ya no se ofrecen y guarda sin sacarlos", () => {
    const { e, id } = armar();
    const hacer = vi.fn();
    const props = { lavado: e.lavados[0], estado: e, hacer, cerrar: nada };
    let ultimo = usar(CambiarServicio, props);
    expect(boton(ultimo, "Intermedio").props["aria-pressed"]).toBe(true);
    expect(boton(ultimo, "Motor").props["aria-pressed"]).toBe(true);
    expect([hayBoton(ultimo, "Premium"), hayBoton(ultimo, "Óptica")]).toEqual([false, false]);
    expect(renderToStaticMarkup(ultimo)).toContain("Ya no se ofrece: Intermedio, Motor. Podés dejarlo; si lo sacás, no se vuelve a poner.");
    expect(boton(ultimo, "Guardar cambios").props.disabled).toBe(true);
    ultimo = usar(CambiarServicio, props, (x) => (boton(x, "Chasis").props.onClick as () => void)(), (x) => (boton(x, "Guardar cambios").props.onClick as (ev?: unknown) => void)());
    expect(hacer).toHaveBeenCalledWith({ tipo: "cambiarServicio", datos: { lavadoId: id, servicio: "intermedio", extras: ["motor", "chasis"] } }, expect.anything());
  });
});
