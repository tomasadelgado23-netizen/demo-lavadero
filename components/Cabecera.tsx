import { resumenDelDia } from "@/lib/consultas";
import { LOCALES, nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { COLOR_LOCAL } from "./Lateral";

/** Arriba del mostrador, en la computadora: el local donde se carga, con sus autos de hoy. */
export function Cabecera(props: { estado: Estado; local: LocalId; setLocal: (l: LocalId) => void }) {
  const { estado, local, setLocal } = props;
  const resumen = resumenDelDia(estado);

  return (
    <div className="hidden items-center gap-3 border-b border-borde px-8 py-3 lg:flex bajita:py-2">
      <fieldset className="flex rounded-[10px] bg-lateral p-[3px] ring-1 ring-borde ring-inset">
        <legend className="sr-only">Local</legend>
        {LOCALES.map((l) => (
          <label
            key={l}
            className={`flex min-h-8 cursor-pointer items-center gap-2 rounded-[7px] px-3.5 whitespace-nowrap transition-colors has-focus-visible:outline-2 has-focus-visible:outline-tinta ${
              local === l ? "bg-hundido font-medium text-tinta shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]" : "text-tinta-suave hover:text-tinta"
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
      <p className="text-sm text-tinta-tenue">Autos lavados hoy en cada local</p>
    </div>
  );
}
