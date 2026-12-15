import { describe, expect, it } from "vitest";
import { cargarAuto, editarAgenda, reservarAMano } from "./acciones";
import { DIA } from "./formato";
import { avisoDeSobrecupo, lunesDe, quienesVienen, semanaDe, turnosConLugar } from "./semana";
import { crearSemilla } from "./semilla";
import type { Estado } from "./tipos";
import { HOY, MANANA, a, base, reservan } from "./pruebas/cupos";

const LUNES = Date.UTC(2026, 11, 7);
const AVISO = "Este turno ya está completo: queda en sobrecupo.";

function aMano(e: Estado, dia: number, hora: number, cliente: { id: string } | { nombre: string; telefono: string; patente: string }) {
  const r = reservarAMano(e, { local: 2, dia, hora, cliente });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return r.estado;
}
const nuevo = (k: number) => ({ nombre: `Cliente ${k}`, telefono: `35155577${k}0`, patente: `AE${100 + k}AA` });
/** El turno de las 17 de hoy (en curso: son las 17:30) lleno con tres reservas a mano. */
const llenoAhora = () => [1, 2, 3].reduce((e, k) => aMano(e, HOY, 17, nuevo(k)), base());

describe("la semana de un local (S11)", () => {
  it("el lunes de cualquier día de la semana", () => {
    expect(lunesDe(HOY + 17 * 3_600_000)).toBe(LUNES);
    expect(lunesDe(LUNES)).toBe(LUNES);
    expect(lunesDe(Date.UTC(2026, 11, 13))).toBe(LUNES);
  });

  it("trae de lunes a domingo: seis días abiertos con sus turnos y el domingo cerrado", () => {
    const semana = semanaDe(base(), 2, LUNES);
    expect(semana.map((d) => d.dia)).toEqual(Array.from({ length: 7 }, (_, i) => LUNES + i * DIA));
    expect(semana.map((d) => d.abre)).toEqual([true, true, true, true, true, true, false]);
    expect(semana[6].turnos).toEqual([]);
    expect(semana[2].turnos.map((t) => t.hora)).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
    expect(semana.map((d) => d.hoy)).toEqual([false, true, false, false, false, false, false]);
    expect(semana.map((d) => d.pasado)).toEqual([true, false, false, false, false, false, false]);
  });

  it("cada turno con una sola lectura: libre, completo, sobrecupo o ya pasó", () => {
    const e = reservan(aMano(base(), MANANA, 11, { id: "juan" }), 2, 3, "mañana a las 10");
    const martes = semanaDe(e, 2, LUNES)[1].turnos;
    expect(martes.find((t) => t.hora === 16)).toMatchObject({ estado: "paso", ahora: false });
    expect(martes.find((t) => t.hora === 17)).toMatchObject({ estado: "libre", libres: 3, ahora: true });
    const miercoles = semanaDe(e, 2, LUNES)[2].turnos;
    expect(miercoles.find((t) => t.hora === 10)).toMatchObject({ estado: "completo", libres: 0, ocupados: 3, cupo: 3 });
    expect(miercoles.find((t) => t.hora === 11)).toMatchObject({ estado: "libre", libres: 2, ocupados: 1 });
    // Bajar el cupo no cancela: queda en sobrecupo.
    const r = editarAgenda(e, 2, { abre: "9", cierra: "19", cupo: "2", cerrados: [0] });
    if (!r.ok) throw new Error("no guardó");
    expect(semanaDe(r.estado, 2, LUNES)[2].turnos.find((t) => t.hora === 10)).toMatchObject({ estado: "sobrecupo", libres: 0 });
  });

  it("usa la agenda del local: otro horario y otros días cerrados", () => {
    const r = editarAgenda(base(), 2, { abre: "8", cierra: "12", cupo: "3", cerrados: [0, 1] });
    if (!r.ok) throw new Error("no guardó");
    const semana = semanaDe(r.estado, 2, LUNES);
    expect(semana.map((d) => d.abre)).toEqual([false, true, true, true, true, true, false]);
    expect(semana[3].turnos.map((t) => t.hora)).toEqual([8, 9, 10, 11]);
    expect(semanaDe(r.estado, 1, LUNES)[0].turnos).toHaveLength(10);
  });

  it("la semilla: hoy a las 18 el turno de Local 2 está completo", () => {
    const martes = semanaDe(crearSemilla(HOY), 2, LUNES)[1].turnos;
    expect(martes.find((t) => t.hora === 18)?.estado).toBe("completo");
  });

  it("los turnos con lugar de ese día, para ofrecer otra hora", () => {
    const e = reservan(base(), 2, 3, "mañana a las 10");
    expect(turnosConLugar(e, 2, MANANA).map((t) => t.hora)).toEqual([9, 11, 12, 13, 14, 15, 16, 17, 18]);
    expect(turnosConLugar(e, 2, HOY).map((t) => t.hora)).toEqual([17, 18]);
    expect(turnosConLugar(e, 2, Date.UTC(2026, 11, 13))).toEqual([]);
  });
});

describe("quién viene en un turno (S11)", () => {
  it("cada reserva con nombre, teléfono y patente; falta, llegó o no vino; y si se puede cancelar", () => {
    const e = aMano(aMano(llenoAhora(), MANANA, 10, { id: "juan" }), MANANA, 10, nuevo(4));
    expect(quienesVienen(e, 2, MANANA, 10)).toMatchObject([
      { clienteId: "juan", nombre: "Juan Pérez", telefono: "3515550001", patente: "AB123CD", estado: "falta", aMano: true, cancelable: true },
      { nombre: "Cliente 4", patente: "AE104AA", estado: "falta", cancelable: true },
    ]);
    const llego = cargarAuto(e, { patente: "AE101AA", telefono: "3515557710", servicio: "tradicional", local: 2 });
    if (!llego.ok) throw new Error("no cargó");
    expect(quienesVienen(llego.estado, 2, HOY, 17).map((p) => [p.nombre, p.estado, p.cancelable])).toEqual([
      ["Cliente 1", "llego", false],
      ["Cliente 2", "falta", true],
      ["Cliente 3", "falta", true],
    ]);
    const despues = { ...llego.estado, ahora: a(HOY, 18, 5) };
    expect(quienesVienen(despues, 2, HOY, 17).map((p) => [p.estado, p.cancelable])).toEqual([
      ["llego", false],
      ["noVino", false],
      ["noVino", false],
    ]);
  });
});

describe("aviso de sobrecupo al cargar un auto (S11)", () => {
  it("si el turno de ahora está completo, avisa; igual se carga y el turno queda en sobrecupo", () => {
    const e = llenoAhora();
    expect(avisoDeSobrecupo(e, 2, "AD456EF", "3515559999")).toBe(AVISO);
    const r = cargarAuto(e, { patente: "AD456EF", telefono: "3515559999", servicio: "tradicional", local: 2, nombre: "Pedro" });
    if (!r.ok) throw new Error("no cargó");
    expect(semanaDe(r.estado, 2, LUNES)[1].turnos.find((t) => t.hora === 17)).toMatchObject({ estado: "sobrecupo", ocupados: 4 });
  });

  it("no avisa si hay lugar, si el que llega tenía reserva hoy, ni en el otro local", () => {
    expect(avisoDeSobrecupo(base(), 2, "AD456EF", "3515559999")).toBeNull();
    expect(avisoDeSobrecupo(llenoAhora(), 2, "AE 102 AA", "")).toBeNull();
    expect(avisoDeSobrecupo(llenoAhora(), 2, "", "3515557720")).toBeNull();
    expect(avisoDeSobrecupo(llenoAhora(), 1, "AD456EF", "3515559999")).toBeNull();
  });

  it("fuera de horario no hay turno: no avisa", () => {
    expect(avisoDeSobrecupo({ ...llenoAhora(), ahora: a(HOY, 20) }, 2, "AD456EF", "3515559999")).toBeNull();
  });
});
