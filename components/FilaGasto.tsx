import type { Movimiento } from "@/lib/consultas";
import { tipoDeGasto } from "@/lib/consultas/caja";
import { hora, pesos } from "@/lib/formato";
import { CATEGORIAS, nombreMedio } from "@/lib/negocio";
import { ACCION, DETALLE, FILA, HORA, LUGAR, Medio } from "./FilasCaja";

type Props = {
  mov: Extract<Movimiento, { tipo: "gasto" }>;
  /** Un gasto conjunto lo corrige solo el dueño (QA final, S2). */
  corregible: boolean;
  confirmando: boolean;
  editar: () => void;
  preguntar: () => void;
  anular: () => void;
  noAnular: () => void;
};

/**
 * Un gasto de hoy: «Editar» abre la hoja; «Anular» pide confirmar, porque no se
 * deshace. Uno de los dos locales va marcado y dice que no sale de la caja (S33).
 */
export function FilaGasto({ mov, corregible, confirmando, editar, preguntar, anular, noAnular }: Props) {
  const { gasto: g, conjunto } = mov;
  const detalle = `${CATEGORIAS[g.categoria].nombre}${tipoDeGasto(g) === "fijo" ? " · costo fijo" : ""}${conjunto ? " · los dos locales, no sale de la caja" : ""}`;
  return (
    <li className={FILA}>
      <span className={HORA}>{hora(g.hora)}</span>
      <span className={LUGAR.patente}>
        <span className="inline-flex min-h-6 min-w-22 items-center justify-center rounded-[5px] px-1.5 text-xs font-medium whitespace-nowrap text-tinta-suave shadow-[inset_0_0_0_1px_var(--borde-fuerte)]">
          {conjunto ? "Gasto conjunto" : "Gasto"}
        </span>
      </span>
      <span className={DETALLE} title={`${g.concepto} · ${detalle}`}>
        <span className="lg:hidden">{hora(g.hora)} · {nombreMedio(g.medio)} · </span>
        <span className="max-lg:text-tinta">{g.concepto}</span>
        <span className="text-[0.8125rem] text-tinta-suave"> · {detalle}</span>
      </span>
      <Medio medio={g.medio} />
      <span className={`text-right font-mono text-tinta-suave tabular-nums max-lg:text-left ${LUGAR.monto}`}>−{pesos(g.monto)}</span>
      <span className={`flex items-center justify-end gap-0.5 max-lg:flex-col max-lg:items-end ${LUGAR.accion}`}>
        {!corregible ? null : confirmando ? (
          <>
            <span className="text-[0.8125rem] text-tinta-suave max-lg:sr-only">¿Anular?</span>
            <button type="button" onClick={anular} className={`${ACCION} text-error`} aria-label={`Sí, anular ${g.concepto}`}>
              Sí, anular
            </button>
            <button type="button" onClick={noAnular} className={ACCION} autoFocus>
              No
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={editar} className={ACCION} aria-label={`Editar ${g.concepto}`} aria-haspopup="dialog">
              Editar
            </button>
            <button type="button" onClick={preguntar} className={`${ACCION} text-tinta-suave`} aria-label={`Anular ${g.concepto}`} data-anular={g.id}>
              Anular
            </button>
          </>
        )}
      </span>
    </li>
  );
}
