import { cierreDelDia } from "../consultas";
import { inicioDelDia } from "../formato";
import { leerPesos } from "../pesos";
import type { Estado, LocalId } from "../tipos";

/** `esperado`: lo que decía la pantalla al contar. Sin internet, otro equipo pudo mover la caja antes de que llegue. */
export type DatosArqueo = { local: LocalId; contado: string; nota: string; esperado?: number };
export type ResultadoArqueo = { ok: true; estado: Estado } | { ok: false; errores: { contado?: string; nota?: string } };

/** El encargado cuenta el efectivo de su local, sin el fondo. Volver a contar pisa el de hoy. */
export function arquear(e: Estado, datos: DatosArqueo): ResultadoArqueo {
  if (datos.contado.trim() === "") return { ok: false, errores: { contado: "Poné cuánto efectivo contaste, por ejemplo 139.500." } };
  const lectura = leerPesos(datos.contado);
  if (!lectura.ok) return { ok: false, errores: { contado: lectura.error } };
  const nota = datos.nota.trim();
  // Una diferencia sin explicar no le sirve al dueño: a la noche no sabe si faltó cambio o plata.
  const enCaja = datos.esperado ?? cierreDelDia(e).locales[datos.local - 1].enCaja;
  if (lectura.pesos !== enCaja && nota === "") {
    return { ok: false, errores: { nota: "No coincide: anotá por qué, por ejemplo «faltó cambio»." } };
  }
  const arqueo = { local: datos.local, contado: lectura.pesos, nota: nota === "" ? null : nota, hora: e.ahora, esperado: enCaja };
  const otros = e.arqueos.filter((a) => a.local !== datos.local || inicioDelDia(a.hora) !== inicioDelDia(e.ahora));
  return { ok: true, estado: { ...e, arqueos: [...otros, arqueo] } };
}
