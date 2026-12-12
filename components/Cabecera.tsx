import { resumenDelDia } from "@/lib/consultas";
import { LOCALES, NEGOCIO, nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { IconoAjustes } from "./Iconos";

export type Seccion = "mostrador" | "avisos" | "clientes" | "caja" | "finanzas" | "ajustes";

export const SECCIONES: { id: Exclude<Seccion, "ajustes">; texto: string; corto: string }[] = [
  { id: "mostrador", texto: "Mostrador", corto: "Mostrador" },
  { id: "avisos", texto: "Notificaciones", corto: "Avisos" },
  { id: "clientes", texto: "Clientes", corto: "Clientes" },
  { id: "caja", texto: "Caja", corto: "Caja" },
  { id: "finanzas", texto: "Finanzas", corto: "Finanzas" },
];

/** El color de cada local: el mismo punto en la cabecera y la misma línea en el gráfico. */
export const COLOR_LOCAL: Record<LocalId, string> = { 1: "var(--ambar)", 2: "var(--serie-2)" };

const PESTANA = "flex min-h-9 items-center gap-1.5 rounded-lg px-3 whitespace-nowrap transition-colors";
const ACTIVA = "bg-tinta font-medium text-lateral";
const QUIETA = "text-tinta-suave hover:bg-hundido hover:text-tinta";

/** Arriba, en la computadora: las secciones y, en el mostrador, el local con sus autos de hoy. */
export function Cabecera(props: {
  estado: Estado;
  seccion: Seccion;
  irA: (s: Seccion) => void;
  local: LocalId;
  setLocal: (l: LocalId) => void;
}) {
  const { estado, seccion, irA, local, setLocal } = props;
  const avisos = estado.avisos.filter((a) => !a.resuelto).length;
  const resumen = resumenDelDia(estado);

  return (
    <header className="hidden min-h-16 items-center gap-8 border-b border-borde bg-lateral px-8 lg:flex">
      <h1 className="text-[1.1875rem] whitespace-nowrap">{NEGOCIO}</h1>
      <nav aria-label="Secciones" className="flex flex-1 items-center gap-1">
        {SECCIONES.map(({ id, texto }) => (
          <button
            key={id}
            type="button"
            aria-current={seccion === id ? "page" : undefined}
            onClick={() => irA(id)}
            className={`${PESTANA} ${seccion === id ? ACTIVA : QUIETA}`}
          >
            {texto}
            {id === "avisos" && avisos > 0 ? (
              <span className="rounded-full bg-ambar px-1.5 font-mono text-xs leading-[1.125rem] font-normal text-sobre-ambar tabular-nums">
                {avisos}
                <span className="sr-only"> pendientes</span>
              </span>
            ) : null}
          </button>
        ))}
        {/* Lo que arma el dueño, al final: no es del día a día del encargado. */}
        <button
          type="button"
          aria-current={seccion === "ajustes" ? "page" : undefined}
          onClick={() => irA("ajustes")}
          className={`${PESTANA} ml-auto ${seccion === "ajustes" ? ACTIVA : QUIETA}`}
        >
          <IconoAjustes />
          Ajustes
        </button>
      </nav>

      {seccion === "mostrador" ? (
        <fieldset className="flex rounded-[10px] bg-hundido p-[3px]">
          <legend className="sr-only">Local</legend>
          {LOCALES.map((l) => (
            <label
              key={l}
              className={`flex min-h-8 cursor-pointer items-center gap-2 rounded-[7px] px-3.5 whitespace-nowrap transition-colors has-focus-visible:outline-2 has-focus-visible:outline-tinta ${
                local === l ? "bg-superficie font-medium text-tinta shadow-[0_1px_2px_rgb(28_27_25/0.12)]" : "text-tinta-suave hover:text-tinta"
              }`}
            >
              <input type="radio" name="local-cabecera" checked={local === l} onChange={() => setLocal(l)} className="sr-only" />
              <span aria-hidden className="size-2 rounded-full" style={{ background: COLOR_LOCAL[l] }} />
              {nombreLocal(l)}
              <span className="font-mono text-xs font-normal text-tinta-tenue tabular-nums">
                {resumen.locales.find((r) => r.local === l)?.autos ?? 0}
                <span className="sr-only"> autos lavados hoy</span>
              </span>
            </label>
          ))}
        </fieldset>
      ) : null}
    </header>
  );
}
