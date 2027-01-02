// Cola manual (odd/tasks/cola-y-carga.md, S1 y S2): el auto cargado con esta versión espera a que el encargado toque «Lavar».
// Lo guardado sin el dato nuevo (`colaManual`) se reaplica igual que siempre.
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DetalleDelAuto } from "@/components/DetalleDelAuto";
import { FormularioAuto } from "@/components/FormularioAuto";
import { ListaSalidas } from "@/components/ListaSalidas";
import { PantallaMostrador } from "@/components/PantallaMostrador";
import { PestanasMostrador } from "@/components/PestanasMostrador";
import { BotonDelAuto } from "@/components/TarjetaDelAuto";
import { useBorradorAuto } from "@/components/usarBorradorAuto";
import { crearBaseDePrueba, crearUsuarioDePrueba, type BaseDePrueba } from "@/test/base-de-prueba";
import { cargarAuto, cerrarDiaDelSistema, editarHorario, pasarASecado, type DatosAuto } from "./acciones";
import { anularLavado, volverEtapa } from "./acciones/anular";
import { cambiarServicio, textoCambioServicio } from "./acciones/cambiar-servicio";
import { NO_CORRESPONDE, admitir, intentar, pedir, type Comando, type Pedido } from "./comandos";
import { SERVICIO_DETAILING } from "./detailing";
import { listoDe, puedeEstar } from "./estimacion";
import { DIA, MINUTO, hora, inicioDelDia } from "./formato";
import { esperandoEn, estadoDe, lavandoEn } from "./lugares";
import { proyeccion } from "./proyeccion";
import { vacio } from "./pruebas/locales";
import { buscarNodo, hayBoton, tocar, usar } from "./pruebas/tocar";
import { accesoA, type Contexto } from "./servidor/acceso";
import { cargarEstado, estadoInicial, procesarComandos } from "./servidor/comandos";
import { formaValida } from "./servidor/forma";
import { DE_OTRO_LOCAL, autorizar } from "./servidor/permisos";
import type { Estado, Lavado } from "./tipos";

type Arbol = Parameters<typeof buscarNodo>[0];
/** Sin DOM se dibuja siempre la computadora: acá se puede pedir el celular. */
const pantalla = vi.hoisted(() => ({ escritorio: true }));
vi.mock("@/components/usarEscritorio", () => ({ useEsEscritorio: () => pantalla.escritorio }));

afterEach(() => {
  vi.unstubAllGlobals();
  pantalla.escritorio = true;
});
const nada = () => {};
const html = <P extends object>(C: ComponentType<P>, props: P) => renderToStaticMarkup(createElement(C, props));
const texto = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
let reloj = 5e8;
const inicio = () => (reloj += 60_000);

let k = 0;
function cargado(e: Estado, cambio: Partial<DatosAuto> = {}) {
  const i = k++;
  const r = cargarAuto(e, { patente: `AF${100 + i}CM`, telefono: `3514448${100 + i}`, servicio: "tradicional", local: 1, nombre: `Cliente ${i}`, salida: "18:00", ...cambio });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  return { e: r.estado, l: r.estado.lavados.at(-1) as Lavado, esperando: r.esperando };
}
/** Con esta versión: queda en la cola. */
const aCola = (e: Estado, cambio: Partial<DatosAuto> = {}) => cargado(e, { colaManual: true, ...cambio });
const base = (lugares = 3): Estado => {
  const v = vacio();
  return { ...v, ahora: inicioDelDia(v.ahora) + 10 * 60 * MINUTO, locales: { ...v.locales, 1: { ...v.locales[1], lugares } } };
};
const de = (e: Estado, id: string) => e.lavados.find((l) => l.id === id)!;
const etapa = (e: Estado, l: Lavado) => estadoDe(de(e, l.id));
const ids = (ls: Lavado[]) => ls.map((l) => l.id);
let n = 0;
const mandar = (e: Estado, p: Pedido) => intentar(e, { ...p, id: `cm${++n}`, hora: e.ahora + MINUTO, local: 1 } as Comando);
const bien = (r: { ok: true; estado: Estado } | { ok: false }): Estado => {
  if (!r.ok) throw new Error(JSON.stringify(r));
  return r.estado;
};
const lavar = (e: Estado, l: Lavado) => bien(mandar(e, pedir("pasarALavado", { lavadoId: l.id })));

describe("S1: todo auto de lavado queda en espera", () => {
  it("con lugar libre también, ordenado por la hora de retiro", () => {
    const a = aCola(base(), { salida: "19:00" });
    const b = aCola(a.e, { salida: "17:00" });
    const c = aCola(b.e, { salida: "18:00" });
    expect([a.esperando, b.esperando, c.esperando]).toEqual([true, true, true]);
    expect(ids(esperandoEn(c.e, 1))).toEqual([b.l.id, c.l.id, a.l.id]);
    expect(lavandoEn(c.e, 1)).toEqual([]);
  });
  it("no tiene límite", () => {
    let e = base(1);
    for (let i = 0; i < 25; i++) e = aCola(e).e;
    expect(esperandoEn(e, 1)).toHaveLength(25);
  });
  it("no entra solo al liberarse un lugar, al cambiar los lugares ni al anular", () => {
    const adentro = cargado(base(1));
    const { e, l } = aCola(adentro.e);
    expect(etapa(pasarASecado(e, adentro.l.id), l)).toBe("esperando");
    expect(etapa(bien(editarHorario(e, 1, { lugares: "8" })), l)).toBe("esperando");
    expect(etapa(bien(anularLavado(e, adentro.l.id)), l)).toBe("esperando");
  });
  it("no frena al que entra solo (sin la marca) aunque se retire antes", () => {
    const adentro = cargado(base(1));
    const manual = aCola(adentro.e, { salida: "12:00" });
    const viejo = cargado(manual.e, { salida: "20:00" });
    expect(viejo.esperando).toBe(true);
    const e = pasarASecado(viejo.e, adentro.l.id);
    expect([etapa(e, manual.l), etapa(e, viejo.l)]).toEqual(["esperando", "lavando"]);
  });
  it("el cierre de las 21 no lo empieza ni lo termina: sigue en espera al otro día", () => {
    const adentro = cargado(base(1));
    const { e, l } = aCola(adentro.e);
    const cerrado = cerrarDiaDelSistema({ ...e, ahora: inicioDelDia(e.ahora) + 21 * 60 * MINUTO + MINUTO }, inicioDelDia(e.ahora), false);
    expect(etapa(cerrado, adentro.l)).toBe("listo");
    expect(de(cerrado, l.id)).toEqual(l);
  });
  it("el detailing no cambia: entra si hay cupo y no guarda la marca", () => {
    const { l, esperando } = aCola(base(), { servicio: SERVICIO_DETAILING });
    expect(esperando).toBe(false);
    expect(l).not.toHaveProperty("colaManual");
  });
  it("un detailing que pasa a lavado cae en la cola; de vuelta a detailing, pierde la marca", () => {
    const { e, l } = cargado(base(), { servicio: SERVICIO_DETAILING });
    const r = bien(cambiarServicio(e, l.id, "tradicional", [], { salida: "18:00", colaManual: true }));
    expect(de(r, l.id)).toMatchObject({ esperando: true, colaManual: true });
    expect(textoCambioServicio(e, r, l.id)).toContain("Quedó en espera.");
    const vuelta = de(bien(cambiarServicio(r, l.id, SERVICIO_DETAILING, [], { colaManual: true })), l.id);
    expect(vuelta).toMatchObject({ detailing: true });
    expect(vuelta).not.toHaveProperty("colaManual");
    expect(vuelta).not.toHaveProperty("esperando");
  });
  it("cambiar entre dos lavados no lo mueve: el que se lava sigue, el de la cola sigue", () => {
    const lavando = cargado(base());
    expect(etapa(bien(cambiarServicio(lavando.e, lavando.l.id, "premium", [], { colaManual: true })), lavando.l)).toBe("lavando");
    const cola = aCola(base());
    expect(de(bien(cambiarServicio(cola.e, cola.l.id, "premium", [])), cola.l.id)).toMatchObject({ esperando: true, colaManual: true });
  });
  it("la estimación sigue: cuenta a los de la cola como si entraran al liberarse los lugares", () => {
    const uno = aCola(base(1), { salida: "11:00" });
    const dos = aCola(uno.e, { salida: "12:00" });
    expect(hora(listoDe(dos.e, uno.l)!)).toBe("10:45");
    expect(hora(listoDe(dos.e, dos.l)!)).toBe("11:15");
    expect(hora(puedeEstar(dos.e, 1, "tradicional"))).toBe("12:00"); // 11:45 y el margen
  });
});

describe("«Lavar» (`pasarALavado`)", () => {
  it("pasa a Lavando a esa hora y no deja rastros de la cola", () => {
    const { e, l } = aCola(base());
    const r = de(lavar(e, l), l.id);
    expect(estadoDe(r)).toBe("lavando");
    expect(r.empezo).toBe(e.ahora + MINUTO);
    expect(r).not.toHaveProperty("esperando");
    expect(r).not.toHaveProperty("colaManual");
  });
  it("elige el encargado: puede entrar uno que no es el primero, y también uno de la cola de antes", () => {
    const adentro = cargado(base(1));
    const viejo = cargado(adentro.e, { salida: "20:00" });
    const manual = aCola(viejo.e, { salida: "12:00" });
    const conLugar = { ...manual.e, locales: base(3).locales };
    expect(etapa(lavar(conLugar, viejo.l), viejo.l)).toBe("lavando");
    expect(etapa(lavar(conLugar, manual.l), viejo.l)).toBe("esperando");
  });
  it("con Lavando lleno no entra lo nuevo; lo ya aceptado se reaplica igual", () => {
    const { e, l } = aCola(cargado(base(1)).e);
    const pedido = pedir("pasarALavado", { lavadoId: l.id });
    expect(admitir(e, pedido)).toBe("Lavando lleno");
    expect(admitir({ ...e, locales: base(2).locales }, pedido)).toBeNull();
    expect(mandar(e, pedido).ok).toBe(true);
  });
  it("no corresponde para uno que no espera, un detailing o uno que no está", () => {
    const lavando = cargado(base());
    const det = cargado(cargado(base(), { servicio: SERVICIO_DETAILING }).e, { servicio: SERVICIO_DETAILING });
    expect(det.esperando).toBe(true);
    for (const [e, lavadoId] of [[lavando.e, lavando.l.id], [det.e, det.l.id], [det.e, "no-existe"]] as const)
      expect(mandar(e, pedir("pasarALavado", { lavadoId }))).toEqual({ ok: false, motivo: NO_CORRESPONDE });
  });
  it("tiene su forma y es del encargado de ese local", () => {
    const { e, l } = aCola(base());
    expect(formaValida("pasarALavado", { lavadoId: l.id })).toBe(true);
    expect(formaValida("pasarALavado", { lavadoId: l.id, otro: 1 })).toBe(false);
    const c = { ...pedir("pasarALavado", { lavadoId: l.id }), id: "x", hora: e.ahora, local: null } as Comando;
    expect([autorizar("dueno", e, c), autorizar(1, e, c), autorizar(2, e, c)]).toEqual([null, null, DE_OTRO_LOCAL]);
    expect(proyeccion(e, 1).lavados).toEqual([l]);
    expect(proyeccion(e, 2).lavados).toEqual([]);
  });
});

describe("volver a la cola un «Lavar» tocado por error", () => {
  it("queda en la cola, en su orden, y no vuelve a entrar solo", () => {
    const { e, l } = aCola(base(1));
    const r = bien(mandar(lavar(e, l), pedir("volverEtapa", { lavadoId: l.id, aCola: true })));
    expect(de(r, l.id)).toEqual(l);
    expect(etapa(bien(editarHorario(r, 1, { lugares: "5" })), l)).toBe("esperando");
  });
  it("libera su lugar: entra el que entra solo (de antes)", () => {
    const { e, l } = aCola(base(1));
    const viejo = cargado(lavar(e, l));
    const r = bien(volverEtapa(viejo.e, l.id, true));
    expect([etapa(r, l), etapa(r, viejo.l)]).toEqual(["esperando", "lavando"]);
  });
  it("solo desde Lavando y solo si lo pide: dos equipos que vuelven de Secado no lo mandan a la cola", () => {
    const { e, l } = cargado(base());
    expect(volverEtapa(e, l.id)).toEqual({ ok: false, errores: { lavado: NO_CORRESPONDE } });
    const seco = pasarASecado(e, l.id);
    expect(volverEtapa(seco, l.id, true)).toEqual({ ok: false, errores: { lavado: NO_CORRESPONDE } });
    const det = cargado(base(), { servicio: SERVICIO_DETAILING });
    expect(volverEtapa(det.e, det.l.id, true).ok).toBe(false);
    expect(formaValida("volverEtapa", { lavadoId: l.id, aCola: true })).toBe(true);
    expect(formaValida("volverEtapa", { lavadoId: l.id })).toBe(true);
    expect(formaValida("volverEtapa", { lavadoId: l.id, aCola: "sí" })).toBe(false);
  });
});

describe("en la pantalla", () => {
  it("«Lavar» en la tarjeta manda el comando y lo dice; el doble toque no pasa otro", () => {
    const a = aCola(base());
    const b = aCola(a.e);
    const hacer = vi.fn();
    const t = inicio();
    const toque = (l: Lavado, cuando: number) => usar(BotonDelAuto, { lavado: l, estado: b.e, hacer, abrir: nada }, (x) => tocar(x, "Lavar", cuando));
    toque(a.l, t);
    toque(b.l, t + 150);
    expect(hacer.mock.calls).toEqual([[{ tipo: "pasarALavado", datos: { lavadoId: a.l.id } }, { texto: `${a.l.patente} pasó a Lavando.` }]]);
  });
  it("está en la columna, en «Por hora» y en la hoja; lleno dice «Sin lugar» y no se toca", () => {
    const { e, l } = aCola(base(1));
    const lleno = cargado(e).e;
    for (const ver of [
      (x: Estado) => html(PantallaMostrador, { estado: x, hacer: nada, local: 1 }),
      (x: Estado) => html(ListaSalidas, { estado: x, hacer: nada, local: 1, abrir: nada }),
      (x: Estado) => html(DetalleDelAuto, { lavado: l, estado: x, hacer: nada, ir: nada }),
    ]) {
      expect(ver(e)).toMatch(/>Lavar</);
      expect(ver(lleno)).toMatch(/disabled=""[^>]*>Sin lugar</);
      expect(ver(lleno)).toContain("1 de 1 lugar ocupado");
    }
    const det = cargado(cargado(base(), { servicio: SERVICIO_DETAILING }).e, { servicio: SERVICIO_DETAILING });
    expect(usar(BotonDelAuto, { lavado: det.l, estado: det.e, hacer: nada, abrir: nada })).toBeNull();
  });
  it("en la hoja de uno que se lava, «Volver a la espera»; un detailing no lo tiene", () => {
    const { e, l } = aCola(base());
    const estado = lavar(e, l);
    const hacer = vi.fn();
    usar(DetalleDelAuto, { lavado: de(estado, l.id), estado, hacer, ir: nada }, (x) => tocar(x, "Volver a la espera", inicio()));
    expect(hacer.mock.calls).toEqual([[{ tipo: "volverEtapa", datos: { lavadoId: l.id, aCola: true } }, { texto: `${l.patente} volvió a la espera.` }]]);
    const det = cargado(base(), { servicio: SERVICIO_DETAILING });
    expect(hayBoton(usar(DetalleDelAuto, { lavado: det.l, estado: det.e, hacer: nada, ir: nada }), "Volver a la espera")).toBe(false);
  });
  it("al cargar manda la marca, dice que queda en espera y no que entra solo", () => {
    vi.stubGlobal("document", { getElementById: () => null, querySelector: () => null });
    const estado = cargado(base(1)).e;
    const hacer = vi.fn();
    const alCargar = vi.fn();
    const Carga = () => FormularioAuto({ estado, hacer, local: 1, borrador: useBorradorAuto(estado), alCargar });
    const borrador = (x: Arbol, id: string) => buscarNodo(x, (y) => id in y.props).props;
    const fin = usar(Carga, {},
      (x) => (borrador(x, "escribirPatente").escribirPatente as (v: string) => void)("AB123CD"),
      (x) => (borrador(x, "setTelefono").setTelefono as (v: string) => void)("3516120000"),
      (x) => (borrador(x, "setNombre").setNombre as (v: string) => void)("Rita"),
      (x) => (borrador(x, "onServicio").onServicio as (v: string) => void)("tradicional"),
      (x) => (borrador(x, "setSalida").setSalida as (v: string) => void)("18:00"),
      (x) => (buscarNodo(x, (y) => y.type === "form").props.onSubmit as (ev: unknown) => void)({ preventDefault: nada, timeStamp: inicio() }));
    expect(hacer.mock.calls[0][0].datos).toMatchObject({ patente: "AB123CD", colaManual: true });
    expect(hacer.mock.calls[0][1]).toEqual({ texto: "AB123CD cargado en Local 1: queda en espera." });
    expect(alCargar.mock.calls).toEqual([[true]]);
    expect(texto(renderToStaticMarkup(fin))).not.toMatch(/lugares? ocupado|se libere/);
  });
  it("en el celular, la pestaña «En espera» está siempre", () => {
    const h = html(PestanasMostrador, { paso: "lavando", elegir: nada, cuentas: { esperando: 0, lavando: 3, secado: 0, retirar: 0 } });
    expect(texto(h)).toBe("En espera 0 Lavando 3 Secado 0 Listos 0");
  });
  it("y queda elegida después de cargar, aunque la cola se vacíe", () => {
    pantalla.escritorio = false;
    const paso = (x: Arbol) => buscarNodo(x, (y) => y.type === PestanasMostrador).props.paso;
    const cargar = (x: Arbol) => (buscarNodo(x, (y) => y.type === FormularioAuto).props.alCargar as (v: boolean) => void)(true);
    const props = { estado: base(), hacer: nada, local: 1 as const };
    expect(paso(usar(PantallaMostrador, props))).toBe("lavando");
    expect(paso(usar(PantallaMostrador, props, cargar))).toBe("esperando");
  });
});

describe("S2: lo guardado se reaplica igual (PGlite)", () => {
  let bd: BaseDePrueba;
  let enc: Contexto;
  const HORA = Date.UTC(2026, 11, 10, 12);
  const SERVIDOR = new Date(HORA + 13 * 60 * 60_000);
  let u = 0;
  const uuid = () => `00000000-0000-4000-8000-${String(++u).padStart(12, "0")}`;
  const comando = (tipo: string, datos: unknown) => ({ id: uuid(), tipo, datos, hora: HORA + u * MINUTO });
  const auto = (patente: string, cambio: object = {}) =>
    comando("cargarAuto", { patente, telefono: `35155512${String(u % 100).padStart(2, "0")}`, servicio: "tradicional", local: 1, nombre: "Rita", salida: "18:00", ...cambio });
  const mandarAlServidor = async (...cs: ReturnType<typeof comando>[]) => (await procesarComandos(bd.db, enc, cs, SERVIDOR)).map((r) => [r.aceptada, r.motivo]);
  const estado = async () => (await cargarEstado(accesoA(bd.db))).estado;

  beforeAll(async () => {
    bd = await crearBaseDePrueba();
    const id = await crearUsuarioDePrueba(bd.db, "enc@cola.test", { rol: "encargado", local: 1 });
    enc = (await accesoA(bd.db).contextoDe({ user: { id } }))!;
  });
  afterAll(() => bd.cerrar());
  beforeEach(async () => {
    await bd.cliente.exec("DELETE FROM acciones; DELETE FROM instantaneas;");
  });

  it("los comandos de la versión anterior se aceptan y dan, campo por campo, lo de siempre", async () => {
    const autos = [0, 1, 2, 3, 4, 5].map((i) => auto(`AB10${i}CD`, { salida: i === 5 ? "17:00" : "18:00" }));
    const det = auto("AC456DE", { servicio: SERVICIO_DETAILING });
    const seco = comando("pasarASecado", { lavadoId: autos[0].id });
    const cruza = comando("cambiarServicio", { lavadoId: det.id, servicio: "tradicional", extras: [], salida: "19:00" });
    expect((await mandarAlServidor(...autos, det, seco, cruza)).every(([ok]) => ok)).toBe(true);
    const e = await estado();
    expect(e.fallidas).toBeUndefined();
    // Los 5 primeros entraron solos; al pasar uno a secado entró el sexto; el que vino de detailing esperó.
    const comun = (c: typeof autos[number], salida: number) => ({
      id: c.id, clienteId: `${c.id}:cliente`, patente: (c.datos as DatosAuto).patente, local: 1, servicio: "tradicional", extras: [], importe: 30000,
      entro: c.hora, salida: inicioDelDia(HORA) + salida * 60 * MINUTO, listo: null, cobro: null,
    });
    expect(e.lavados).toEqual([
      { ...comun(autos[0], 18), secado: seco.hora },
      ...autos.slice(1, 5).map((c) => comun(c, 18)),
      { ...comun(autos[5], 17), empezo: seco.hora },
      { ...comun(det, 19), esperando: true },
    ]);
  });
  it("sobre una instantánea de antes, y con el cierre: los de la cola vieja entran y se terminan solos; el nuevo sigue en cola", async () => {
    let foto: Estado = { ...estadoInicial(), ahora: HORA };
    for (let i = 0; i < 6; i++) foto = cargado(foto).e;
    const viejo = foto.lavados[5];
    expect(viejo.esperando).toBe(true);
    await accesoA(bd.db).guardarInstantanea(0, foto);
    const nuevo = auto("AB123CD", { colaManual: true, salida: "13:00" });
    expect(await mandarAlServidor(nuevo, comando("pasarASecado", { lavadoId: foto.lavados[0].id }))).toEqual([[true, null], [true, null]]);
    const e = await estado();
    expect([etapa(e, viejo), estadoDe(de(e, nuevo.id))]).toEqual(["lavando", "esperando"]);
    const cerrado = cerrarDiaDelSistema(e, inicioDelDia(HORA), false);
    expect([etapa(cerrado, viejo), estadoDe(de(cerrado, nuevo.id))]).toEqual(["listo", "esperando"]);
    // Al otro día sigue igual y se puede pasar con «Lavar».
    expect(estadoDe(de(cerrarDiaDelSistema(cerrado, inicioDelDia(HORA) + DIA, false), nuevo.id))).toBe("esperando");
  });
  it("el servidor rechaza un «Lavar» sin lugar y acepta el que entra; al rearmar da lo mismo", async () => {
    const autos = [0, 1, 2, 3, 4].map((i) => auto(`AB20${i}CD`));
    const nuevo = auto("AB123CD", { colaManual: true });
    await mandarAlServidor(...autos, nuevo);
    expect(await mandarAlServidor(comando("pasarALavado", { lavadoId: nuevo.id }))).toEqual([[false, "Lavando lleno"]]);
    const seco = comando("pasarASecado", { lavadoId: autos[0].id });
    const lava = comando("pasarALavado", { lavadoId: nuevo.id });
    expect(await mandarAlServidor(seco, lava, comando("volverEtapa", { lavadoId: nuevo.id, aCola: true }), comando("pasarALavado", { lavadoId: nuevo.id }))).toEqual(Array(4).fill([true, null]));
    const e = await estado();
    expect(e.fallidas).toBeUndefined();
    expect(estadoDe(de(e, nuevo.id))).toBe("lavando");
  });
});
