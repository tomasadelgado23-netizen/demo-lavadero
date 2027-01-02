// Sueldos en Caja (odd/tasks/sueldos.md), S1 a S5: los comandos y las cuentas.
import { describe, expect, it } from "vitest";
import { admitir, aplicar, intentar, type Comando } from "./comandos";
import { cierreDelDia, estadoDeLaCaja, filtrarMovimientos, gastosDeHoy, movimientosDeHoy } from "./consultas";
import { empleadosDe, nombreDeEmpleado, pagosDeLaSemana } from "./consultas/sueldos";
import { finanzas, gananciaPorDia } from "./finanzas";
import { DIA } from "./formato";
import { hojaDeCaja } from "./imprimir-caja";
import { hojaDeFinanzas } from "./imprimir-finanzas";
import { a, diaArmado, diaSinContar } from "./pruebas/dia-armado";
import { HOY } from "./pruebas/locales";
import { proyeccion } from "./proyeccion";
import { textoDeRechazos } from "./rechazos";
import { resumenEnNumeros } from "./resumen-21";
import type { Estado, LocalId } from "./tipos";

const NAHUEL = { local: 1 as LocalId, empleado: "Nahuel", pago: "semana" as const, monto: "$ 15.000", detalle: "44 horas", medio: "efectivo" as const };
type Pago = Omit<typeof NAHUEL, "pago" | "medio" | "detalle"> & { pago: "dia" | "semana" | "extra" | "adelanto"; medio: "efectivo" | "transferencia"; detalle?: string };
const pago = (id: string, datos: Partial<Pago> = {}, hora = a(20)): Comando => ({ id, tipo: "pagarSueldo", datos: { ...NAHUEL, ...datos }, hora, local: null }) as Comando;
const comando = (tipo: string, datos: unknown, hora = a(20)) => ({ id: "otro", tipo, datos, hora, local: null }) as Comando;
const pagar = (e: Estado, ...cs: Comando[]) => cs.reduce((x, c) => {
  const r = intentar(x, c);
  if (!r.ok) throw new Error(r.motivo);
  return r.estado;
}, e);

describe("pagar un sueldo (S1)", () => {
  it("queda con empleado, qué se le paga, monto, detalle y medio, con el id y la hora del comando", () => {
    const e = pagar(diaSinContar(), pago("s1", { empleado: "  Nahuel   Paz ", detalle: " 44  horas " }));
    expect(e.gastos.at(-1)).toEqual({
      id: "s1", local: 1, concepto: "Sueldo de Nahuel Paz", monto: 15000, medio: "efectivo", categoria: "personal", tipo: "diario", hora: a(20),
      sueldo: { empleado: "Nahuel Paz", pago: "semana", detalle: "44 horas" },
    });
    expect(pagar(diaSinContar(), pago("s1", { detalle: " " })).gastos.at(-1)?.sueldo).toEqual({ empleado: "Nahuel", pago: "semana" });
  });

  it("sin empleado o con un monto que no vale para un gasto no entra, y no cambia nada", () => {
    const e = diaSinContar();
    expect(intentar(e, pago("s1", { empleado: "  " }))).toEqual({ ok: false, motivo: "Poné a quién le pagás." });
    for (const monto of ["", "0", "-500", "1500,50", "20.000.000"]) {
      const gasto = intentar(e, comando("cargarGasto", { local: 1, concepto: "Agua", monto, medio: "efectivo", categoria: "otro" }));
      expect(gasto.ok).toBe(false);
      expect(intentar(e, pago("s1", { monto }))).toEqual(gasto);
      expect(aplicar(e, pago("s1", { monto }))).toBe(e);
    }
  });

  it("el largo de lo escrito lo mira `admitir`, solo para lo nuevo", () => {
    const e = diaSinContar();
    expect(admitir(e, pago("s1"))).toBeNull();
    expect(admitir(e, pago("s1", { empleado: "a".repeat(61) }))).toMatch(/60 letras/);
    expect(admitir(e, pago("s1", { detalle: "a".repeat(61) }))).toMatch(/60 letras/);
    expect(intentar(e, pago("s1", { empleado: "a".repeat(61) })).ok).toBe(true);
  });

  it("sugiere los empleados del local, una vez cada uno aunque cambien mayúsculas y espacios; un gasto «Personal» no es un empleado", () => {
    const e = pagar(diaSinContar(), pago("s1"), pago("s2", { empleado: "nahuel" }), pago("s3", { empleado: "Brian" }), pago("s4", { empleado: "Ana", local: 2 }));
    expect(empleadosDe(e, 1)).toEqual(["Brian", "nahuel"]);
    expect(empleadosDe(e, 2)).toEqual(["Ana"]);
    expect(empleadosDe(diaSinContar(), 2)).toEqual([]);
    // Al pagar de nuevo, se escribe como ya estaba.
    expect(nombreDeEmpleado(pagar(diaSinContar(), pago("s1")), 1, " NAHUEL ")).toBe("Nahuel");
    expect(nombreDeEmpleado(e, 2, " nahuel  paz ")).toBe("nahuel paz");
  });
});

describe("la caja (S2)", () => {
  it("en efectivo baja el efectivo y el esperado del conteo; por transferencia queda registrado y no los toca", () => {
    const e = diaSinContar();
    expect(estadoDeLaCaja(pagar(e, pago("s1")), 1).enCaja).toBe(52000 - 15000);
    const t = cierreDelDia(pagar(e, pago("s1", { medio: "transferencia" }))).locales[0];
    expect([t.enCaja, t.sueldos, t.sueldosEfectivo]).toEqual([52000, 15000, 0]);
  });

  it("un sueldo en efectivo después de contar pide volver a contar; uno por transferencia, no", () => {
    expect(estadoDeLaCaja(pagar(diaArmado(), pago("s1", {}, a(20, 5))), 1).estado).toBe("recontar");
    expect(estadoDeLaCaja(pagar(diaArmado(), pago("s1", { medio: "transferencia" }, a(20, 5))), 1).estado).toBe("faltan");
  });

  it("si lo único en efectivo del día fue un sueldo, igual hay que contar", () => {
    const e = pagar({ ...diaSinContar(), lavados: [], gastos: [] }, pago("s1"));
    expect(estadoDeLaCaja(e, 1)).toMatchObject({ enCaja: -15000, boton: "Contar la caja" });
    expect(cierreDelDia({ ...e, ahora: a(21) }).locales[0].faltaContar).toBe(true);
  });
});

describe("ya cobró esta semana (S3)", () => {
  // HOY es martes 8/12: la semana va del lunes 7 al domingo 13.
  const e = pagar(
    diaSinContar(),
    pago("domingo", { monto: "1" }, HOY - 2 * DIA + 23 * 3_600_000),
    pago("lunes", { pago: "adelanto", monto: "20.000", detalle: undefined }, HOY - DIA),
    pago("martes", { empleado: " NAHUEL ", pago: "extra", detalle: "3 horas" }),
    pago("brian", { empleado: "Brian" }),
    pago("otro-local", { local: 2 }),
  );

  it("suma de lunes a domingo, en ese local, aunque se escriba distinto", () => {
    const s = pagosDeLaSemana(e, 1, "  nahuel ");
    expect(s.pagos.map((p) => p.id)).toEqual(["lunes", "martes"]);
    expect(s.total).toBe(35000);
    const domingo = { ...e, ahora: HOY + 5 * DIA + 23 * 3_600_000 };
    expect(pagosDeLaSemana(domingo, 1, "Nahuel").total).toBe(35000);
    expect(pagosDeLaSemana({ ...e, ahora: HOY + 6 * DIA }, 1, "Nahuel").pagos).toEqual([]);
  });

  it("sin nombre o con uno sin pagos, nada; al corregir no cuenta el que se corrige", () => {
    expect(pagosDeLaSemana(e, 1, " ").pagos).toEqual([]);
    expect(pagosDeLaSemana(e, 1, "Nah").pagos).toEqual([]);
    expect(pagosDeLaSemana(e, 1, "Nahuel", "martes").total).toBe(20000);
  });
});

describe("aparte de los gastos y una sola vez (S4)", () => {
  const antes = diaSinContar();
  const e = pagar(antes, pago("s1"), pago("s2", { empleado: "Brian", monto: "10000", medio: "transferencia" }), pago("s3", { empleado: "Ana", local: 2, monto: "5000" }));
  const suma = (xs: { monto: number }[]) => xs.reduce((t, x) => t + x.monto, 0);
  const pagado = { 1: 25000, 2: 5000, ambos: 30000 };

  it("caja, conteo, movimientos, hoja impresa, Finanzas, gráfico y resumen de las 21 dicen lo mismo", () => {
    for (const [local, enCaja] of [[1, 37000], [2, 96000]] as const) {
      const c = cierreDelDia(e).locales[local - 1];
      const previo = cierreDelDia(antes).locales[local - 1];
      expect([c.enCaja, c.sueldos]).toEqual([enCaja, pagado[local]]);
      expect([c.gastos, c.gastosEfectivo, c.sinEfectivo, c.porCategoria, c.porTipo]).toEqual([previo.gastos, previo.gastosEfectivo, previo.sinEfectivo, previo.porCategoria, previo.porTipo]);
      expect(gastosDeHoy(e, local)).toEqual(gastosDeHoy(antes, local));

      // El conteo: contar justo lo que tiene que haber coincide.
      const contada = pagar(e, comando("arquear", { local, contado: String(enCaja), nota: "", esperado: enCaja }));
      expect(estadoDeLaCaja(contada, local).estado).toBe("coincide");

      const movs = movimientosDeHoy(e, local);
      expect(suma(filtrarMovimientos(movs, "sueldos"))).toBe(pagado[local]);
      expect(filtrarMovimientos(movs, "gastos")).toEqual(filtrarMovimientos(movimientosDeHoy(antes, local), "gastos"));
      expect(new Set(movs.map((m) => m.id)).size).toBe(movs.length);

      const papel = hojaDeCaja(e, local);
      expect(papel).toMatchObject({ sueldos: pagado[local], esperado: enCaja });
      expect(papel.gastosDelDia + papel.costosFijos).toBe(previo.gastos);
      // Con todo lo cobrado y pagado del día, la ganancia de «Hoy» es la de Caja.
      expect(finanzas(e, local, "hoy").ganancia).toBe(c.cobrado - c.gastos - c.sueldos);
    }
    expect(cierreDelDia(e)).toMatchObject({ enCaja: 133000, sueldos: 30000, sueldosEfectivo: 20000 });

    for (const local of [1, 2, "ambos"] as const) {
      for (const periodo of ["hoy", "semana", "mes"] as const) {
        const [f, previo] = [finanzas(e, local, periodo), finanzas(antes, local, periodo)];
        expect(f).toEqual({ ...previo, sueldos: pagado[local], ganancia: previo.ganancia - pagado[local] });
        expect(f.ganancia).toBe(f.ingresos - f.gastos - f.sueldos);
        expect(gananciaPorDia(e, local, periodo).reduce((t, d) => t + (d.ganancia ?? 0), 0)).toBe(f.ganancia);
        const papel = hojaDeFinanzas(e, local, periodo);
        expect([papel.sueldos, papel.ganancia, suma(papel.filasGastos)]).toEqual([f.sueldos, f.ganancia, f.gastos]);
      }
    }

    const { texto } = resumenEnNumeros(e);
    expect(texto.split("\n").filter((l) => l.includes("Sueldos"))).toEqual(["Sueldos: $30.000"]);
    expect(texto).toContain("Local 1: $37.000 en caja");
    expect(texto).toContain("Local 2: $96.000 en caja");
    expect(resumenEnNumeros(antes).texto).not.toContain("ueldo");
  });

  it("si la caja de un local tiene algo raro, el resumen explica también los sueldos", () => {
    const tarde = { ...e, ahora: a(21, 5) };
    expect(resumenEnNumeros(tarde).texto).toContain("Gastos $28.000, $8.000 en efectivo. Sueldos $25.000, $15.000 en efectivo");
  });

  it("un equipo con la versión anterior lo ve como un gasto «Personal» completo: no falla y su efectivo da igual", () => {
    const visto = JSON.parse(JSON.stringify(proyeccion(e, 1))) as Estado;
    // La cuenta de la versión anterior: todo lo de `gastos`, sin mirar `sueldo`.
    const salio = suma(visto.gastos.filter((g) => g.local === 1 && g.medio === "efectivo" && g.hora >= HOY));
    expect(cierreDelDia(visto).locales[0].porMedio.efectivo - salio).toBe(37000);
    expect(visto.gastos.at(-1)).toMatchObject({ concepto: "Sueldo de Brian", categoria: "personal", tipo: "diario", medio: "transferencia" });
  });
});

describe("corregir y anular (S5)", () => {
  const e = pagar(diaSinContar(), pago("s1"));
  const datos = { empleado: "Brian", pago: "dia" as const, monto: "9.000", medio: "transferencia" as const };

  it("corregirlo deja el mismo sueldo, con su hora y su local", () => {
    const r = pagar(e, comando("editarSueldo", { sueldoId: "s1", datos }, a(20, 30)));
    expect(r.gastos).toHaveLength(e.gastos.length);
    expect(r.gastos.at(-1)).toEqual({ ...e.gastos.at(-1), concepto: "Sueldo de Brian", monto: 9000, medio: "transferencia", sueldo: { empleado: "Brian", pago: "dia" } });
    expect(estadoDeLaCaja(r, 1).enCaja).toBe(52000);
  });

  it("con errores no cambia nada, y un gasto no se corrige como sueldo", () => {
    expect(intentar(e, comando("editarSueldo", { sueldoId: "s1", datos: { ...datos, empleado: "" } }))).toEqual({ ok: false, motivo: "Poné a quién le pagás." });
    expect(intentar(e, comando("editarSueldo", { sueldoId: "g1", datos })).ok).toBe(false);
    expect(intentar(e, comando("editarSueldo", { sueldoId: "no-esta", datos })).ok).toBe(false);
    expect(admitir(e, comando("editarSueldo", { sueldoId: "s1", datos: { ...datos, detalle: "a".repeat(61) } }))).toMatch(/60 letras/);
  });

  it("anularlo deja todo como si no se hubiera cargado", () => {
    const r = pagar(e, comando("anularGasto", { gastoId: "s1" }));
    expect(r.gastos).toEqual(diaSinContar().gastos);
  });

  it("un sueldo no se corrige como gasto (la versión anterior lo dejaría a medias); un gasto, sí", () => {
    const gasto = { local: 1, concepto: "Agua", monto: "1.000", medio: "credito", categoria: "otro" };
    expect(admitir(e, comando("editarGasto", { gastoId: "s1", datos: gasto }))).toMatch(/Es un sueldo/);
    expect(admitir(e, comando("editarGasto", { gastoId: "g1", datos: gasto }))).toBeNull();
    expect(pagar(e, comando("editarGasto", { gastoId: "g1", datos: gasto })).gastos[0]).toMatchObject({ id: "g1", concepto: "Agua", monto: 1000 });
  });

  it("si no se guarda, el aviso dice de quién era el sueldo", () => {
    const dice = (comando: Comando) => textoDeRechazos([{ comando, motivo: "X" }] as Parameters<typeof textoDeRechazos>[0], e);
    expect(dice(pago("s9", { empleado: " Brian " }))).toBe("No se guardó 1 cambio. Sueldo de Brian, $15.000 en efectivo. X");
    expect(dice(comando("editarSueldo", { sueldoId: "s1", datos }))).toMatch(/^No se guardó 1 cambio\. Corrección del sueldo de Nahuel, \$/);
    expect(dice(comando("anularGasto", { gastoId: "s1" }))).toMatch(/^No se guardó 1 cambio\. Anulación del sueldo de Nahuel, \$/);
    expect(dice(comando("anularGasto", { gastoId: "g1" }))).toBe("No se guardó 1 cambio. Anulación del gasto Shampoo, $8.000 en efectivo. X");
  });
});
