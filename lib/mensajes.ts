import type { Cierre, CierreLocal, Dormido, Resumen } from "./consultas";
import { DIA, MINUTO, diaCorto, hora, pesos } from "./formato";
import { CATEGORIAS, CATEGORIAS_EN_ORDEN, EFECTIVO, NEGOCIO, nombreLocal, nombreTrabajo, servicioDe } from "./negocio";
import type { Catalogo, Cliente, Lavado, LocalId } from "./tipos";

/** Todos los textos de WhatsApp. Si cambia el tono, cambia acá. */

const hola = (c: Cliente) => (c.nombre ? `¡Hola, ${c.nombre.split(" ")[0]}!` : "¡Hola!");
const autos = (n: number) => (n === 1 ? "1 auto" : `${n} autos`);

/** Va en todo mensaje que ofrece algo (marketing para Meta). Nunca en el aviso de auto listo. */
const BAJA = "Si no querés recibir promos, respondé BAJA.";

/** Cambia cada marca, como {saludo}, por lo de este cliente. Las que no conoce quedan como están. */
const completar = (plantilla: string, marcas: Record<string, string>) =>
  plantilla.replace(/\{(\w+)\}/g, (marca, nombre: string) => marcas[nombre] ?? marca);

/** El aviso con el texto que eligió el dueño: cada marca se cambia por lo de este auto, con los nombres del catálogo de su local. */
export const autoListo = (c: Cliente, l: Lavado, plantilla: string, catalogo: Catalogo) =>
  completar(plantilla, {
    saludo: hola(c),
    patente: l.patente,
    local: nombreLocal(l.local),
    trabajo: nombreTrabajo(catalogo, l.servicio, l.extras),
    precio: pesos(l.importe),
  });

/** El recordatorio suave del seguimiento, con el texto del dueño. Sin descuento. */
export const recordatorio = (c: Cliente, plantilla: string, dias: number, patente: string) =>
  `${completar(plantilla, { saludo: hola(c), dias: String(dias), patente })}\n\n${BAJA}`;

/** La promo para el que no vuelve, con el texto del dueño. */
export const promoRecontacto = (c: Cliente, plantilla: string, descuento: number) =>
  `${completar(plantilla, { saludo: hola(c), descuento: String(descuento) })}\n\n${BAJA}`;

/** Para el equipo: quién es, por su nombre si lo tiene, y con qué auto. */
const quien = (c: Cliente, patente: string) => (c.nombre ? `${c.nombre.split(" ")[0]} (${patente})` : patente);

export const avisoRecordatorio = (c: Cliente, patente: string, dias: number, ritmo: number) =>
  `${quien(c, patente)} venía cada ${ritmo} días y hace ${dias} que no viene. ¿Le mandás el recordatorio?`;

export const avisoRecontactar = (c: Cliente, patente: string, dias: number, ritmo: number) =>
  `${quien(c, patente)} no vuelve hace ${dias} días, venía cada ${ritmo}. ¿Lo recontactás?`;

/** Para el equipo: pasó el día de su reserva y no lavó en ese local. */
export const avisoNoVino = (c: Cliente, patente: string, dia: number, minutos: number) =>
  `${quien(c, patente)} había reservado para el ${cuando(dia, minutos)} y no vino.`;

/** Para el equipo, no para el cliente. */
export const ceraVencida = (c: Cliente, l: Lavado, dias: number, catalogo: Catalogo) =>
  `${c.nombre ?? "Este cliente"} hizo ${(servicioDe(catalogo, l.servicio)?.nombre ?? l.servicio).toLowerCase()} al ${l.patente} hace ${dias} días. ` +
  "La cera ya no protege: es buen momento para ofrecerle otro.";

export const ofertaPremium = (c: Cliente, patente: string) =>
  `${hola(c)} Ya pasaron dos meses del premium del ${patente} y la cera se va gastando. ` +
  "¿Querés que te reservemos otro? Decime qué día.\n\n" +
  BAJA;

export const reservaConfirmada = (dia: number, minutos: number, local: LocalId, descuento: number | null) =>
  `¡Listo! Te espero el ${cuando(dia, minutos)} en ${nombreLocal(local)}` +
  `${descuento ? `, con tu ${descuento}% de descuento` : ""}. 🙌`;

export const cuando = (dia: number, minutos: number) =>
  `${diaCorto(dia)} a las ${hora(dia + minutos * MINUTO)}`;

export const pedirDia = "¡Buenísimo! ¿Qué día te queda bien?";
export const cerradoAEsaHora = "A esa hora estamos cerrados: atendemos de 9 a 19. ¿Qué otro horario te sirve?";
export const yaPaso = "Ese horario ya pasó. ¿Qué otro día te queda bien?";
export const sumadoAPersona = "Se lo sumé al encargado. Te escribe por acá.";
export const paseAPersona = "Eso prefiero que te lo conteste alguien del lavadero. Ya le avisé, te escribe por acá.";
export const deNada = "¡Gracias a vos! Cualquier cosa, escribime por acá.";
export const otraVez = "Ningún problema. Cuando quieras volver, escribime por acá.";
export const bajaConfirmada = "Listo, no te mando más promos. Cuando traigas el auto te aviso igual que está listo.";

/** "18% más que el martes pasado" */
function comparar(total: number, antes: number, ahora: number): string {
  if (antes === 0) return "sin datos de la semana pasada";
  const referencia = `el ${diaCorto(ahora - 7 * DIA)}`;
  const pct = Math.round(((total - antes) / antes) * 100);
  return pct === 0 ? `igual que ${referencia}` : `${Math.abs(pct)}% ${pct > 0 ? "más" : "menos"} que ${referencia}`;
}

const porLocal = (r: Resumen, ahora: number) =>
  r.locales
    .map((l) => `*${nombreLocal(l.local)}*\n${pesos(l.total)} · ${autos(l.autos)}\n${comparar(l.total, l.totalAntes, ahora)}`)
    .join("\n\n");

type Caja = Omit<CierreLocal, "local" | "arqueo">;

/** "Contado: $139.000, faltan $500", o que todavía no contó. */
function arqueo(l: CierreLocal): string[] {
  const a = l.arqueo;
  if (!a) return [`${nombreLocal(l.local)} todavía no contó la caja`];
  const cuanto = Math.abs(a.diferencia);
  const resultado = a.diferencia === 0 ? "coincide" : `${a.diferencia < 0 ? "faltan" : "sobran"} ${pesos(cuanto)}`;
  return [
    `Contado: ${pesos(a.contado)}, ${resultado}`,
    ...(a.nota ? [`Nota: ${a.nota}`] : []),
    ...(a.cambioDespues ? ["Hubo movimientos en efectivo después de contar"] : []),
  ];
}

/** La caja de un local, con el arqueo al final. */
const cajaDe = (l: CierreLocal) => `*${nombreLocal(l.local)}*\n${porMedio(l)}\n${arqueo(l).join("\n")}`;

/** "Gastos: $40.000 (Insumos $28.000, Personal $12.000)", y lo que no salió de la caja. */
function gastos(c: Caja): string[] {
  if (c.gastos === 0) return ["Gastos: $0"];
  const partes = CATEGORIAS_EN_ORDEN.filter((k) => c.porCategoria[k] > 0).map(
    (k) => `${CATEGORIAS[k].nombre} ${pesos(c.porCategoria[k])}`,
  );
  const sinEfectivo = c.gastos - c.gastosEfectivo;
  return [
    `Gastos: ${pesos(c.gastos)} (${partes.join(", ")})`,
    ...(sinEfectivo > 0 ? [`Pagado sin efectivo: ${pesos(sinEfectivo)} (no sale de la caja)`] : []),
  ];
}

/** Efectivo y cada medio que tuvo movimiento, gastos y lo que queda en la caja. */
function porMedio(c: Caja): string {
  const medios = c.medios.filter((m) => m.id === EFECTIVO || c.porMedio[m.id] > 0).map(
    (m) => `${m.nombre}: ${pesos(c.porMedio[m.id])}`,
  );
  return [
    ...medios,
    ...gastos(c),
    `Efectivo en caja: ${pesos(c.enCaja)}`,
    ...(c.porCobrar > 0 ? [`Por cobrar: ${pesos(c.porCobrar)}`] : []),
  ].join("\n");
}

export const caja = (c: Cierre, ahora: number) =>
  `La caja de hoy, hasta las ${hora(ahora)}:\n\n` +
  c.locales.map(cajaDe).join("\n\n") +
  `\n\n*Los dos juntos*\nCobrado: ${pesos(c.cobrado)}\nEfectivo en caja: ${pesos(c.enCaja)}`;

/** `recontactar`: los avisos del seguimiento que el equipo tiene abiertos. */
export const reporte = (r: Resumen, ahora: number, recontactar: number, c: Cierre) =>
  `Así cerró el ${diaCorto(ahora)}:\n\n${porLocal(r, ahora)}\n\n` +
  `*Los dos juntos*\n${pesos(r.total)} · ${autos(r.autos)}\n${comparar(r.total, r.totalAntes, ahora)}\n` +
  // Los gastos conjuntos no son de ningún local: van con los dos (S33).
  (c.conjuntos > 0 ? `Gastos conjuntos: ${pesos(c.conjuntos)} (no salen de ninguna caja)\n` : "") +
  "\n" +
  `*Caja*\n\n${c.locales.map(cajaDe).join("\n\n")}` +
  (recontactar > 0 ? `\n\n${paraRecontactar(recontactar)}` : "");

export const paraRecontactar = (n: number) =>
  n === 1 ? "Hoy hay 1 cliente para recontactar." : `Hoy hay ${n} clientes para recontactar.`;

export const facturacionHoy = (r: Resumen, ahora: number) =>
  `Hoy, hasta las ${hora(ahora)}:\n\n${porLocal(r, ahora)}\n\n` +
  `En total, ${pesos(r.total)}. Comparo contra la misma hora de la semana pasada.`;

export function quienNoVuelve(lista: Dormido[]): string {
  if (lista.length === 0) return "Nadie: todos tus clientes vinieron en los últimos 30 días.";
  const filas = lista.slice(0, 5).map((d) => `• ${d.cliente.nombre ?? "Sin nombre"}, ${d.cliente.autos.join(" y ")}: ${d.dias} días`);
  const resto = lista.length > 5 ? `\ny ${lista.length - 5} más.` : "";
  const titulo =
    lista.length === 1
      ? "1 cliente no viene hace más de 30 días:"
      : `${lista.length} clientes no vienen hace más de 30 días:`;
  return `${titulo}\n\n${filas.join("\n")}${resto}\n\nDesde Clientes les podés mandar una promo.`;
}

export const duenoNoEntiendo =
  "Eso todavía no te lo sé contestar. Preguntame cuánto facturaste hoy en cada local, cómo cerró la caja, o quién no vuelve hace un mes.";

/** Las promos del armador. Todas ofrecen algo: llevan la baja. */
export const promoSegundoAuto = (c: Cliente, descuento: number) =>
  `${hola(c)} En ${NEGOCIO}, si traés otro auto el mismo día, el segundo auto sale con ${descuento}% de descuento. 🚗🚗\n\n${BAJA}`;

export const promoCadaN = (c: Cliente, cada: number, descuento: number, faltan: number) =>
  `${hola(c)} En ${NEGOCIO}, cada ${cada} lavados, uno sale con ${descuento}% de descuento. ` +
  `${faltan === 1 ? "¡El próximo es el tuyo!" : `Te faltan ${faltan}.`}\n\n${BAJA}`;

export const promoUnDia = (c: Cliente, dia: number, descuento: number) =>
  `${hola(c)} El ${diaCorto(dia)}, todos los lavados en ${NEGOCIO} tienen ${descuento}% de descuento. ¿Te reservo un horario?\n\n${BAJA}`;

/** Sale por el WhatsApp de un local: lo invita a ese local. */
export const traeTuAuto = (c: Cliente, local: LocalId) =>
  `${hola(c)} ¿Cómo anda el auto? Te esperamos en ${NEGOCIO}, ${nombreLocal(local)}, de 9 a 19. ¿Te reservo un horario?\n\n${BAJA}`;

/** Lo que escribió el dueño, con {saludo} completo. Lleva la baja: es un mensaje a toda la base. */
export const libre = (c: Cliente, texto: string) => `${texto.replaceAll("{saludo}", hola(c))}\n\n${BAJA}`;
