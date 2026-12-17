import { delLocal, escribirDueno } from "../cambios";
import { cierreDelDia, resumenDelDia } from "../consultas";
import { DIA, MINUTO, inicioDelDia } from "../formato";
import { deLocal, empezoA, esperandoEn, estadoDe } from "../lugares";
import * as mensajes from "../mensajes";
import { HORA_REPORTE, LOCALES, minutosDeLavado } from "../negocio";
import { HORA_INICIO, crearJornada } from "../semilla";
import { paraRecontactarEnTotal, seguir } from "../seguimiento";
import type { Estado, Lavado, LocalId } from "../tipos";
import { terminar } from "./listo";
import { avisarCerasVencidas } from "./premium";

type Fin = { id: string; empezo: number; listo: number };

/**
 * A qué hora queda listo cada auto que sigue adentro al cerrar (S31, S13): lo
 * que tarda su servicio desde que empezó a lavarse, nunca después de las 21 de
 * ese día (o de ahora, si ya pasaron). El que espera empieza cuando se libera
 * el primer lugar de su local, en el orden de la fila (primero el que se
 * retira antes, sin hora por llegada) y nunca antes de ahora. El que está en
 * secado no ocupa lugar de lavado (reunión 16/12, S1). El detailing no se
 * termina: se queda días (S3). No la hora del clic.
 */
function finesDelLocal(e: Estado, local: LocalId): Fin[] {
  const adentro = deLocal(e, local).filter((l) => l.listo === null);
  const tope = (l: Lavado) => Math.max(inicioDelDia(l.entro) + HORA_REPORTE * MINUTO, e.ahora);
  const fin = (l: Lavado, desde: number) => Math.max(desde, Math.min(desde + minutosDeLavado(l.servicio) * MINUTO, tope(l)));
  const fines: Fin[] = adentro
    .filter((l) => !l.esperando)
    .map((l) => ({ id: l.id, empezo: empezoA(l), listo: fin(l, empezoA(l)) }));
  // Cuándo se libera cada lugar. Si hay más lavándose que lugares, el primero que termina no libera ninguno.
  const lavando = new Set(adentro.filter((l) => estadoDe(l) === "lavando").map((l) => l.id));
  const ocupan = fines.filter((f) => lavando.has(f.id)).map((f) => f.listo);
  const lugares = delLocal(e, local).lugares;
  const libres = [...ocupan.sort((a, b) => a - b).slice(Math.max(0, ocupan.length - lugares)), ...Array<number>(Math.max(0, lugares - ocupan.length)).fill(0)];
  for (const l of esperandoEn(e, local)) {
    libres.sort((a, b) => a - b);
    const desde = Math.min(Math.max(l.entro, libres.shift() ?? 0, e.ahora), tope(l));
    const listo = fin(l, desde);
    fines.push({ id: l.id, empezo: desde, listo });
    libres.push(listo);
  }
  return fines;
}

/** Los autos que quedaron adentro se terminan (y se avisan) al cerrar, cada uno a su hora y en ese orden. */
const terminarTodos = (e: Estado): Estado =>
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
      return terminar(empezado, id, listo);
    }, e);

/** Son las 21: se cierra el día y al dueño le llega un solo reporte, con los dos locales. */
export function cerrarDia(e: Estado): Estado {
  const alas21 = inicioDelDia(e.ahora) + HORA_REPORTE * MINUTO;
  if (e.ahora >= alas21) return e;
  const cerrado = { ...terminarTodos(e), ahora: alas21 };
  const texto = mensajes.reporte(resumenDelDia(cerrado), cerrado.ahora, paraRecontactarEnTotal(cerrado), cierreDelDia(cerrado));
  return escribirDueno(cerrado, { de: "bot", texto });
}

/**
 * Adelanta el reloj: arma el día con los habituales (entran donde hay lugar),
 * avisa las ceras vencidas y sigue a los que no vuelven, en ese orden (el
 * premium va primero, en los dos locales).
 */
export function adelantarDias(e: Estado, dias: number): Estado {
  const cerrado = terminarTodos(cerrarDia(e));
  const dia = inicioDelDia(e.ahora) + dias * DIA;
  // Cada local con su horario y sus lugares de hoy.
  const capacidad = (local: LocalId) => ({ ...delLocal(cerrado, local).horario, lugares: delLocal(cerrado, local).lugares });
  // El auto que sigue en detailing (S3) no viene a lavarse esos días.
  const adentro = new Set(cerrado.lavados.filter((l) => l.listo === null).map((l) => l.patente));
  const futuro: Estado = {
    ...cerrado,
    ahora: dia + HORA_INICIO * MINUTO,
    lavados: [...cerrado.lavados, ...crearJornada(dia, cerrado.clientes, capacidad).filter((l) => !adentro.has(l.patente))],
  };
  const conCeras = LOCALES.reduce(avisarCerasVencidas, futuro);
  return LOCALES.reduce(seguir, conCeras);
}
