import { Fragment, useState } from "react";
import { anularGasto } from "@/lib/acciones";
import { cierreDelDia, gastosDeHoy } from "@/lib/consultas";
import { hora, pesos } from "@/lib/formato";
import { CATEGORIAS, CATEGORIAS_EN_ORDEN, nombreLocal, nombreMedio } from "@/lib/negocio";
import type { Estado, Gasto, LocalId } from "@/lib/tipos";
import type { Hacer } from "./Demo";

const accion = "min-h-11 rounded-[10px] px-3 font-medium underline-offset-4 hover:underline";

/** La lista de hoy del local. Cada gasto se corrige o se anula; anular pide confirmar, porque no se deshace. */
export function GastosDeHoy(props: { estado: Estado; local: LocalId; hacer: Hacer; editando: string | null; alEditar: (g: Gasto) => void }) {
  const { estado, local, hacer, editando, alEditar } = props;
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const gastos = gastosDeHoy(estado, local);
  const { porCategoria } = cierreDelDia(estado).locales.find((l) => l.local === local) ?? cierreDelDia(estado);
  const categorias = CATEGORIAS_EN_ORDEN.filter((k) => porCategoria[k] > 0);

  const anular = (g: Gasto) => {
    hacer((e) => anularGasto(e, g.id), { texto: `Gasto anulado: ${g.concepto}, ${pesos(g.monto)}.` });
    setConfirmando(null);
  };

  return (
    <section aria-labelledby="gastos-hoy">
      <h2 id="gastos-hoy" className="text-xl font-medium">
        Gastos de hoy <span className="text-tinta-suave">({gastos.length})</span>
      </h2>
      {categorias.length > 0 ? (
        <p className="mt-1 text-tinta-suave">
          {categorias.map((k, i) => (
            <Fragment key={k}>
              {i > 0 ? " · " : ""}
              <span className="whitespace-nowrap">
                {CATEGORIAS[k].nombre} <span className="font-mono tabular-nums text-tinta">{pesos(porCategoria[k])}</span>
              </span>
            </Fragment>
          ))}
        </p>
      ) : null}
      {gastos.length === 0 ? (
        <p className="mt-3 text-tinta-suave">Todavía no hay gastos hoy.</p>
      ) : (
        <ul className="mt-3 divide-y divide-borde border-y border-borde">
          {gastos.map((g) => (
            <li key={g.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 py-2 ${editando === g.id ? "bg-hundido" : ""}`}>
              <span className="min-w-0 flex-1 basis-full sm:basis-0">
                <span className="block truncate">{g.concepto}</span>
                <span className="block text-sm text-tinta-suave tabular-nums">
                  {[CATEGORIAS[g.categoria].nombre, nombreMedio(g.medio), nombreLocal(g.local), hora(g.hora)].join(" · ")}
                </span>
              </span>
              <span className="mr-auto font-medium font-mono tabular-nums sm:mr-0">{pesos(g.monto)}</span>
              {confirmando === g.id ? (
                <span className="flex items-center gap-1">
                  <span className="text-sm text-tinta-suave">¿Anular?</span>
                  <button type="button" onClick={() => anular(g)} className={`${accion} text-error`}>
                    Sí, anular
                  </button>
                  <button type="button" onClick={() => setConfirmando(null)} className={accion}>
                    No
                  </button>
                </span>
              ) : (
                <span className="flex items-center gap-1">
                  <button type="button" onClick={() => alEditar(g)} className={accion} aria-label={`Editar ${g.concepto}`}>
                    Editar
                  </button>
                  <button type="button" onClick={() => setConfirmando(g.id)} className={`${accion} text-tinta-suave`} aria-label={`Anular ${g.concepto}`}>
                    Anular
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
