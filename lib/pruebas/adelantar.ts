import { delLocal } from "../cambios";
import { cerrarDia, terminarTodos } from "../acciones/cierre";
import { avisarCerasVencidas } from "../acciones/premium";
import { DIA, MINUTO, inicioDelDia } from "../formato";
import { LOCALES } from "../negocio";
import { HORA_INICIO, crearJornada } from "../semilla";
import { seguir } from "../seguimiento";
import type { Estado, LocalId } from "../tipos";

/**
 * Para los tests: adelanta el reloj como hacía la demo. Arma el día con los
 * habituales de la semilla (entran donde hay lugar), avisa las ceras vencidas
 * y sigue a los que no vuelven, en ese orden (el premium va primero, en los
 * dos locales). En producción el día lo cierra el servidor (`cerrarDiaDelSistema`).
 */
export function adelantarDias(e: Estado, dias: number): Estado {
  const cerrado = terminarTodos(cerrarDia(e, true), true);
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
  return LOCALES.reduce((x, local) => seguir(x, local, true), conCeras);
}
