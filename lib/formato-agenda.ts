import { DIA } from "./formato";

/** Los textos de la agenda de la semana (S11). Hora de pared guardada como UTC, como todo el reloj. */
const CORTO = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const LARGO = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

const fecha = (dia: number) => new Date(dia);
/** «15/12» */
export const diaYMes = (dia: number) => `${fecha(dia).getUTCDate()}/${fecha(dia).getUTCMonth() + 1}`;
/** «Mar» */
export const diaCortito = (dia: number) => CORTO[fecha(dia).getUTCDay()];
/** «Martes 15/12» */
export const diaConFecha = (dia: number) => `${LARGO[fecha(dia).getUTCDay()]} ${diaYMes(dia)}`;
/** «mar 15/12» */
export const diaCortoConFecha = (dia: number) => `${diaCortito(dia).toLowerCase()} ${diaYMes(dia)}`;
/** «17:00» */
export const horaDelTurno = (hora: number) => `${String(hora).padStart(2, "0")}:00`;
/** «1 libre», «3 libres» */
export const libres = (n: number) => (n === 1 ? "1 libre" : `${n} libres`);

/** «Lunes 14 al sábado 19 de diciembre», del primer al último día que abre. */
export function rotuloSemana(dias: number[]): string {
  if (dias.length === 0) return "";
  const a = fecha(dias[0]);
  const b = fecha(dias.at(-1)!);
  const desde = `${LARGO[a.getUTCDay()]} ${a.getUTCDate()}${a.getUTCMonth() === b.getUTCMonth() ? "" : ` de ${MES[a.getUTCMonth()]}`}`;
  return `${desde} al ${LARGO[b.getUTCDay()].toLowerCase()} ${b.getUTCDate()} de ${MES[b.getUTCMonth()]}`;
}

/** «Esta semana», «La semana que viene», «La semana pasada» o nada. */
export function semanaRelativa(lunes: number, lunesDeHoy: number): string {
  const semanas = Math.round((lunes - lunesDeHoy) / (7 * DIA));
  return semanas === 0 ? "Esta semana" : semanas === 1 ? "La semana que viene" : semanas === -1 ? "La semana pasada" : "";
}

/** «domingo cerrado», «domingo y lunes cerrado», o nada si abre todos los días. */
export function diasCerrados(cerrados: number[]): string {
  const nombres = [...cerrados].sort((x, y) => ((x + 6) % 7) - ((y + 6) % 7)).map((d) => LARGO[d].toLowerCase());
  if (nombres.length === 0) return "abre todos los días";
  return `${nombres.length === 1 ? nombres[0] : `${nombres.slice(0, -1).join(", ")} y ${nombres.at(-1)}`} cerrado`;
}
