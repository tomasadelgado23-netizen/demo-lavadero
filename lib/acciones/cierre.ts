import { escribirDueno } from "../cambios";
import { cierreDelDia, resumenDelDia } from "../consultas";
import { DIA, MINUTO, inicioDelDia } from "../formato";
import * as mensajes from "../mensajes";
import { abreEseDia, lugaresLibres } from "../agenda";
import { HORA_REPORTE, LOCALES, minutosDeLavado } from "../negocio";
import { HORA_INICIO, crearJornada } from "../semilla";
import { paraRecontactarEnTotal, seguir } from "../seguimiento";
import { vencerReservas } from "../reservas";
import type { Estado, Lavado, LocalId } from "../tipos";
import { terminar } from "./listo";
import { avisarCerasVencidas } from "./premium";

/**
 * A qué hora quedó listo un auto que seguía adentro al cerrar (S31): lo que
 * tarda su servicio después de entrar, nunca después de las 21 de ese día (o de
 * ahora, si ya pasaron) y nunca antes de entrar. No la hora del clic.
 */
function listoAlCerrar(e: Estado, l: Lavado): number {
  const tope = Math.max(inicioDelDia(l.entro) + HORA_REPORTE * MINUTO, e.ahora);
  return Math.max(l.entro, Math.min(l.entro + minutosDeLavado(l.servicio) * MINUTO, tope));
}

/** Los autos que quedaron adentro se terminan (y se avisan) al cerrar, cada uno a su hora y en ese orden. */
const terminarTodos = (e: Estado): Estado =>
  e.lavados
    .filter((l) => l.listo === null)
    .map((l) => ({ id: l.id, momento: listoAlCerrar(e, l) }))
    .sort((a, b) => a.momento - b.momento)
    .reduce((x, { id, momento }) => terminar(x, id, momento), e);

/** Son las 21: se cierra el día y al dueño le llega un solo reporte, con los dos locales. */
export function cerrarDia(e: Estado): Estado {
  const alas21 = inicioDelDia(e.ahora) + HORA_REPORTE * MINUTO;
  if (e.ahora >= alas21) return e;
  const cerrado = { ...terminarTodos(e), ahora: alas21 };
  const texto = mensajes.reporte(resumenDelDia(cerrado), cerrado.ahora, paraRecontactarEnTotal(cerrado), cierreDelDia(cerrado));
  return escribirDueno(cerrado, { de: "bot", texto });
}

/**
 * Adelanta el reloj: en cada local cierra las reservas cuyo día pasó (y avisa
 * quién no vino), avisa las ceras vencidas y sigue a los que no vuelven, en ese
 * orden (el premium va primero, en los dos locales).
 */
export function adelantarDias(e: Estado, dias: number): Estado {
  const cerrado = terminarTodos(cerrarDia(e));
  const dia = inicioDelDia(e.ahora) + dias * DIA;
  // Los que llegan sin reserva entran donde hay lugar (T9): se mira a las 0 de
  // ese día, así cuentan todas sus reservas. El día que el local cierra no se mira.
  const libres = (local: LocalId, d: number, minutos: number) =>
    abreEseDia(cerrado, local, d) ? lugaresLibres({ ...cerrado, ahora: d }, local, d, minutos) : Infinity;
  const futuro: Estado = {
    ...cerrado,
    ahora: dia + HORA_INICIO * MINUTO,
    lavados: [...cerrado.lavados, ...crearJornada(dia, cerrado.clientes, libres)],
  };

  const conReservas = LOCALES.reduce(vencerReservas, futuro);
  const conCeras = LOCALES.reduce(avisarCerasVencidas, conReservas);
  return LOCALES.reduce(seguir, conCeras);
}
