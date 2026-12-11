import { enElLavadero, resumenDelDia } from "@/lib/consultas";
import { LOCALES, NEGOCIO, nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { IconoAjustes, IconoAuto, IconoAvisos, IconoCaja, IconoCargar, IconoClientes, IconoFinanzas } from "./Iconos";

export type Seccion = "cargar" | "lavando" | "avisos" | "clientes" | "caja" | "finanzas" | "ajustes";

/** Las secciones que trabajan sobre un local: la barra marca cuál. */
export const DE_UN_LOCAL: readonly Seccion[] = ["cargar", "lavando"];

const SECCIONES: { id: Seccion; texto: string; Icono: () => React.ReactNode }[] = [
  { id: "cargar", texto: "Cargar auto", Icono: IconoCargar },
  { id: "lavando", texto: "Lavando", Icono: IconoAuto },
  { id: "avisos", texto: "Notificaciones", Icono: IconoAvisos },
  { id: "clientes", texto: "Clientes", Icono: IconoClientes },
  { id: "caja", texto: "Caja", Icono: IconoCaja },
  { id: "finanzas", texto: "Finanzas", Icono: IconoFinanzas },
];

/** El color de cada local: el mismo punto en la barra y la misma línea en el gráfico. */
export const COLOR_LOCAL: Record<LocalId, string> = { 1: "var(--ambar)", 2: "var(--serie-2)" };

const FILA =
  "flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2 text-left text-[0.9375rem] transition-colors";
const ACTIVA = "bg-hundido text-tinta shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]";
const QUIETA = "text-tinta-suave hover:bg-superficie hover:text-tinta";

/** La barra de la izquierda en escritorio: secciones y los locales con sus autos de hoy. */
export function Lateral(props: {
  estado: Estado;
  seccion: Seccion;
  irA: (s: Seccion) => void;
  local: LocalId;
  verLocal: (l: LocalId) => void;
}) {
  const { estado, seccion, irA, local, verLocal } = props;
  const resumen = resumenDelDia(estado);
  const avisos = estado.avisos.filter((a) => !a.resuelto).length;
  const adentro = enElLavadero(estado, local).length;
  const conLocal = DE_UN_LOCAL.includes(seccion);

  return (
    <nav aria-label="Secciones" className="hidden min-h-0 flex-col gap-0.5 overflow-y-auto border-r border-borde bg-lateral px-3 py-6 lg:flex 2xl:px-4 bajita:py-4">
      <h1 className="flex items-center gap-2.5 px-2 pb-6 text-[1.0625rem] font-medium bajita:pb-4">
        <span aria-hidden className="flex size-5.5 items-center justify-center rounded-md bg-tinta">
          <span className="h-1 w-2.5 rounded-full bg-ambar" />
        </span>
        {NEGOCIO}
      </h1>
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
            <span className="ml-auto font-mono text-xs text-ambar tabular-nums">
              {avisos}
              <span className="sr-only"> pendientes</span>
            </span>
          ) : null}
          {id === "lavando" && adentro > 0 ? (
            <span className="ml-auto font-mono text-xs text-tinta-tenue tabular-nums">
              {adentro}
              <span className="sr-only"> en {nombreLocal(local)}</span>
            </span>
          ) : null}
        </button>
      ))}

      <h2 className="px-2 pt-6 pb-2 text-[0.8125rem] text-tinta-tenue">Autos lavados hoy</h2>
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          aria-current={conLocal && local === l ? "true" : undefined}
          onClick={() => verLocal(l)}
          className={`${FILA} ${conLocal && local === l ? ACTIVA : QUIETA}`}
        >
          <span aria-hidden className="mx-[5px] size-2 rounded-full" style={{ background: COLOR_LOCAL[l] }} />
          {nombreLocal(l)}
          <span className="ml-auto font-mono text-xs text-tinta-tenue tabular-nums">
            {resumen.locales.find((r) => r.local === l)?.autos ?? 0}
          </span>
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
