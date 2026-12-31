import { inicioDelPeriodo } from "../finanzas";
import { DIA } from "../formato";
import { PAGOS_SUELDO } from "../negocio";
import type { Estado, LocalId, Sueldo } from "../tipos";
import { esSueldo } from "./caja";

/** Sin espacios de más. El empleado es texto libre, sin alta (S1). */
export const sinEspaciosDeMas = (texto: string) => texto.trim().replace(/\s+/g, " ");
/** Con qué se comparan: mayúsculas y espacios de más no hacen otro empleado (S1). */
const clave = (texto: string) => sinEspaciosDeMas(texto).toLocaleLowerCase("es");

const sueldosDe = (e: Estado, local: LocalId) => e.gastos.filter(esSueldo).filter((g) => g.local === local);

/** Los empleados a los que ya se les pagó en el local, por nombre; cada uno como se escribió la última vez. */
export function empleadosDe(e: Estado, local: LocalId): string[] {
  const nombres = new Map(sueldosDe(e, local).map((g) => [clave(g.sueldo.empleado), g.sueldo.empleado]));
  return [...nombres.values()].toSorted((a, b) => a.localeCompare(b, "es"));
}

/** El nombre para guardar al pagar: si ya estaba, como estaba. */
export const nombreDeEmpleado = (e: Estado, local: LocalId, texto: string) =>
  empleadosDe(e, local).find((n) => clave(n) === clave(texto)) ?? sinEspaciosDeMas(texto);

/** Lo que ya cobró en la semana, de lunes a domingo, en ese local (S3). `sin`: el que se está corrigiendo. */
export function pagosDeLaSemana(e: Estado, local: LocalId, empleado: string, sin?: string): { total: number; pagos: Sueldo[] } {
  const desde = inicioDelPeriodo(e.ahora, "semana");
  const pagos = sueldosDe(e, local).filter(
    (g) => g.id !== sin && clave(g.sueldo.empleado) === clave(empleado) && g.hora >= desde && g.hora < desde + 7 * DIA,
  ).toSorted((a, b) => a.hora - b.hora);
  return { total: pagos.reduce((t, g) => t + g.monto, 0), pagos };
}

/** «semana, 44 horas»: qué se le pagó. */
export const quePago = ({ sueldo: s }: Sueldo) => [PAGOS_SUELDO[s.pago].toLowerCase(), ...(s.detalle ? [s.detalle] : [])].join(", ");
