import { describe, expect, it } from "vitest";
import { editarHorario, yaSeTermina } from "./acciones";
import { MINUTO } from "./formato";
import { estadoDe, lugaresLibres, lugaresOcupados } from "./lugares";
import { vacio } from "./pruebas/locales";
import { carga, cargaVarios, de } from "./pruebas/lugares";

describe("Ajustes → Horario y lugares (S13)", () => {
  const horario = { abre: "9", cierra: "19", cerrados: [0] };

  it.each(["0", "21", "abc", "3.5", ""])("rechaza «%s» lugares y no cambia nada", (lugares) => {
    const e = vacio();
    const r = editarHorario(e, 2, { ...horario, lugares });
    expect(r).toEqual({ ok: false, errores: { lugares: "Poné cuántos autos se lavan a la vez, de 1 a 20." } });
    expect(e.locales[2].lugares).toBe(3);
  });

  it("guarda los lugares de ese local solo; el horario queda como estaba", () => {
    const r = editarHorario(vacio(), 2, { ...horario, lugares: " 4 " });
    if (!r.ok) throw new Error("no guardó");
    expect(r.estado.locales[2].lugares).toBe(4);
    expect(r.estado.locales[1].lugares).toBe(3);
    expect(r.estado.locales[2].horario).toEqual({ abre: 9, cierra: 19, cerrados: [0] });
  });

  it("el horario se sigue validando como antes", () => {
    const r = editarHorario(vacio(), 2, { abre: "19", cierra: "9", cerrados: [0], lugares: "3" });
    expect(r).toEqual({ ok: false, errores: { horario: "Cierra después de abrir: poné horas de 0 a 24, por ejemplo de 9 a 19." } });
    const todos = editarHorario(vacio(), 2, { ...horario, cerrados: [0, 1, 2, 3, 4, 5, 6], lugares: "3" });
    expect(todos).toEqual({ ok: false, errores: { cerrados: "Tiene que abrir al menos un día." } });
  });

  it("subir los lugares hace entrar a los que esperan; bajarlos no saca a nadie de Lavando", () => {
    const lleno = cargaVarios(vacio(), 2, 3);
    const a = carga(lleno.e, 2);
    const mas = editarHorario(a.e, 2, { ...horario, lugares: "4" });
    if (!mas.ok) throw new Error("no guardó");
    expect(estadoDe(de(mas.estado, a.l.id))).toBe("lavando");
    const menos = editarHorario(mas.estado, 2, { ...horario, lugares: "2" });
    if (!menos.ok) throw new Error("no guardó");
    expect(lugaresOcupados(menos.estado, 2)).toBe(4);
    expect(lugaresLibres(menos.estado, 2)).toBe(0);
    expect(estadoDe(carga(menos.estado, 2).l)).toBe("esperando");
  });
});

describe("el reloj de la demo", () => {
  it("«Ya se termina» pasa un minuto, como cargar o tocar Listo", () => {
    const r = carga(vacio(), 2);
    expect(yaSeTermina(r.e, r.l.id).ahora).toBe(r.e.ahora + MINUTO);
  });
});
