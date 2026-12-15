import { avisosAbiertos } from "@/lib/consultas";
import { NEGOCIO } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { IconoAjustes, IconoAuto, IconoAvisos, IconoCaja, IconoClientes, IconoFinanzas } from "./Iconos";

export type Seccion = "mostrador" | "avisos" | "clientes" | "caja" | "finanzas" | "ajustes";

/** `texto` va en la barra lateral; `corto`, en la barra de abajo del celular (cinco en 360 px). */
export const SECCIONES: { id: Exclude<Seccion, "ajustes">; texto: string; corto: string; Icono: () => React.ReactNode }[] = [
  { id: "mostrador", texto: "Mostrador", corto: "Mostrador", Icono: IconoAuto },
  { id: "avisos", texto: "Notificaciones", corto: "Avisos", Icono: IconoAvisos },
  { id: "clientes", texto: "Clientes", corto: "Clientes", Icono: IconoClientes },
  { id: "caja", texto: "Caja", corto: "Caja", Icono: IconoCaja },
  { id: "finanzas", texto: "Finanzas", corto: "Finanzas", Icono: IconoFinanzas },
];

/** El color de cada local: el mismo punto en el selector y la misma línea en el gráfico. */
export const COLOR_LOCAL: Record<LocalId, string> = { 1: "var(--ambar)", 2: "var(--serie-2)" };

const FILA = "flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2 text-left text-[0.9375rem] transition-colors";
const ACTIVA = "bg-hundido font-medium text-tinta shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]";
const QUIETA = "text-tinta-suave hover:bg-superficie hover:text-tinta";

/** La barra de la izquierda en la computadora: el negocio arriba, las secciones y Ajustes abajo de todo. */
export function Lateral(props: { estado: Estado; local: LocalId; seccion: Seccion; irA: (s: Seccion) => void }) {
  const { estado, local, seccion, irA } = props;
  // Los pendientes del local en el que se está trabajando.
  const avisos = avisosAbiertos(estado, local).length;

  return (
    <nav aria-label="Secciones" className="hidden min-h-0 flex-col gap-0.5 overflow-y-auto border-r border-borde bg-lateral px-3 py-6 lg:flex 2xl:px-4 bajita:py-4">
      <h1 className="flex items-center gap-2.5 px-2 pb-6 text-[1.1875rem] bajita:pb-4">
        <span aria-hidden className="flex size-5.5 items-center justify-center rounded-md bg-tinta">
          <span className="h-1 w-2.5 rounded-full bg-ambar" />
        </span>
        {NEGOCIO}
      </h1>
      {/* Acá, entre el negocio y las secciones, va el local en el que se está trabajando (T46). */}

      {SECCIONES.map(({ id, texto, Icono }) => (
        <button
          key={id}
          type="button"
          aria-current={seccion === id ? "page" : undefined}
          onClick={() => irA(id)}
          className={`${FILA} ${seccion === id ? ACTIVA : QUIETA}`}
        >
          <Icono />
          {texto}
          {id === "avisos" && avisos > 0 ? (
            <span className="ml-auto font-mono text-xs font-normal text-ambar-texto tabular-nums">
              {avisos}
              <span className="sr-only"> pendientes</span>
            </span>
          ) : null}
        </button>
      ))}

      {/* Lo que arma el dueño, abajo de todo: no es del día a día del encargado. */}
      <button
        type="button"
        aria-current={seccion === "ajustes" ? "page" : undefined}
        onClick={() => irA("ajustes")}
        className={`${FILA} mt-auto ${seccion === "ajustes" ? ACTIVA : QUIETA}`}
      >
        <IconoAjustes />
        Ajustes
      </button>
    </nav>
  );
}
