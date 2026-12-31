import { delLocal, escribirDueno } from "../cambios";
import { cierreDelDia, resumenDelDia } from "../consultas";
import { DIA, MINUTO, inicioDelDia } from "../formato";
import { tiemposDe } from "../estimacion";
import { deLocal, empezoA, entraSolo, esperandoEn, estadoDe, hacerLugar } from "../lugares";
import * as mensajes from "../mensajes";
import { HORA_REPORTE, LOCALES } from "../negocio";
import { paraRecontactarEnTotal, seguir } from "../seguimiento";
import type { Estado, Lavado, LocalId } from "../tipos";
import { terminar } from "./listo";
import { avisarCerasVencidas } from "./premium";

/** `libera`: cuándo deja su lugar de lavado. */
type Fin = { id: string; empezo: number; listo: number; libera: number };

/**
 * A qué hora queda listo cada auto que sigue adentro al cerrar (S31, S13): lo
 * que tarda su servicio (o la duración elegida al cargarlo) desde que empezó a lavarse, nunca después de las 21 de
 * ese día (o de ahora, si ya pasaron). El que espera empieza cuando se libera
 * el primer lugar de su local, en el orden de la fila (primero el que se
 * retira antes, sin hora por llegada) y nunca antes de ahora; el de la cola
 * manual no se lavó y sigue ahí (cola-y-carga, S1). El que está en
 * secado no ocupa lugar de lavado (reunión 16/12, S1). El detailing no se
 * termina: se queda días (S3). No la hora del clic.
 */
function finesDelLocal(e: Estado, local: LocalId): Fin[] {
  // Lo que entró después de ahora (cargado después de las 21, antes de que corra el cierre) no se termina.
  const adentro = deLocal(e, local).filter((l) => l.listo === null && l.entro <= e.ahora);
  const tope = (l: Lavado) => Math.max(inicioDelDia(l.entro) + HORA_REPORTE * MINUTO, e.ahora);
  const { lugares } = delLocal(e, local);
  // Sin duración, listo al terminar el lavado. La duración ya cuenta el secado: el lugar se libera antes.
  const fin = (l: Lavado, empezo: number): Fin => {
    const { lavado, total } = tiemposDe(e, l);
    const hasta = (tarda: number) => Math.max(empezo, Math.min(empezo + tarda, tope(l)));
    return { id: l.id, empezo, listo: hasta(l.duracion === undefined ? lavado : total), libera: hasta(lavado) };
  };
  const fines: Fin[] = adentro
    .filter((l) => !l.esperando)
    .map((l) => fin(l, empezoA(l)));
  // Cuándo se libera cada lugar. Si hay más lavándose que lugares, el primero que termina no libera ninguno.
  const lavando = new Set(adentro.filter((l) => estadoDe(l) === "lavando").map((l) => l.id));
  const ocupan = fines.filter((f) => lavando.has(f.id)).map((f) => f.libera);
  const libres = [...ocupan.sort((a, b) => a - b).slice(Math.max(0, ocupan.length - lugares)), ...Array<number>(Math.max(0, lugares - ocupan.length)).fill(0)];
  for (const l of esperandoEn(e, local).filter((x) => entraSolo(x) && x.entro <= e.ahora)) {
    libres.sort((a, b) => a - b);
    const desde = Math.min(Math.max(l.entro, libres.shift() ?? 0, e.ahora), tope(l));
    const suyo = fin(l, desde);
    fines.push(suyo);
    libres.push(suyo.libera);
  }
  return fines;
}

/**
 * Los autos que quedaron adentro se terminan al cerrar, cada uno a su hora y en
 * ese orden. Con `manda` (el WhatsApp sale solo), a cada cliente le sale el aviso de listo.
 */
export const terminarTodos = (e: Estado, manda: boolean): Estado =>
  LOCALES.flatMap((local) => finesDelLocal(e, local))
    .sort((a, b) => a.listo - b.listo)
    .reduce((x, { id, empezo, listo }) => {
      const empezado = {
        ...x,
        lavados: x.lavados.map((l): Lavado => {
          if (l.id !== id || !l.esperando) return l;
          const entra: Lavado = { ...l, empezo };
          delete entra.esperando;
          return entra;
        }),
      };
      return terminar(empezado, id, listo, manda);
    }, e);

/** El reporte del día al dueño, a la hora del estado (las 21). */
function reportar(cerrado: Estado): Estado {
  const texto = mensajes.reporte(resumenDelDia(cerrado), cerrado.ahora, paraRecontactarEnTotal(cerrado), cierreDelDia(cerrado), cerrado);
  return escribirDueno(cerrado, { de: "bot", texto });
}

/**
 * Son las 21: se cierra el día y al dueño le llega un solo reporte, con los dos
 * locales. Con `manda` en falso, los autos que quedaron se terminan sin
 * avisarle a nadie (hasta que haya WhatsApp conectado, S7).
 */
export function cerrarDia(e: Estado, manda: boolean): Estado {
  const alas21 = inicioDelDia(e.ahora) + HORA_REPORTE * MINUTO;
  if (e.ahora >= alas21) return e;
  return reportar({ ...terminarTodos(e, manda), ahora: alas21 });
}

/**
 * El cierre de las 21 que corre solo el servidor, una vez por día (S5): el día
 * `dia` (su inicio, hora de pared), a las 21 de ese día aunque el cron corra
 * más tarde. Termina lo que entró hasta las 21 y quedó adentro (menos el
 * detailing y la cola manual), deja el resumen del dueño y, a las 21, las ceras vencidas y el
 * seguimiento de cada local. Lo que llegó después de las 21 no se termina; si
 * esperaba y el cierre liberó un lugar, entra a la hora en que corre (QA final,
 * S9). El reloj no vuelve atrás. `manda`: si el WhatsApp sale solo (lo trae el
 * comando, ver `whatsappManda`); si no, nada se avisa solo y los recordatorios
 * esperan en Notificaciones. Un día ya cerrado (o uno anterior) no cambia nada:
 * el servidor cierra los días en orden (ver `cerrarElDia`).
 */
export function cerrarDiaDelSistema(e: Estado, dia: number, manda: boolean): Estado {
  const inicio = inicioDelDia(dia);
  if (e.ultimoCierre !== undefined && e.ultimoCierre >= inicio) return e;
  const alas21 = inicio + HORA_REPORTE * MINUTO;
  const cerrado = reportar(terminarTodos({ ...e, ahora: alas21 }, manda));
  const conCeras = LOCALES.reduce(avisarCerasVencidas, cerrado);
  const seguido = LOCALES.reduce((x, local) => seguir(x, local, manda), conCeras);
  const fin: Estado = { ...seguido, ahora: Math.max(e.ahora, alas21), ultimoCierre: inicio };
  // Con varios días para cerrar, solo el último hace lugar: antes, el cierre siguiente termina al que espera a su hora.
  return fin.ahora < alas21 + DIA ? LOCALES.reduce(hacerLugar, fin) : fin;
}
