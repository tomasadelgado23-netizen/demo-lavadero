import { useState } from "react";
import { probar, type PedidoDe } from "@/lib/comandos";
import { etapaAnterior, textoAnular } from "@/lib/acciones/anular";
import type { Estado, Lavado } from "@/lib/tipos";
import type { Hacer } from "./tipos-app";

const ACCION = "boton min-h-10 px-3 text-sm whitespace-nowrap";

/**
 * «⋯» en la tarjeta de un auto (QA 23/12, S2): volver a la etapa anterior y
 * anular el lavado cargado por error. Anular pide confirmar acá mismo (no con
 * `window.confirm`, que en algunos navegadores embebidos da «no» sin mostrar
 * nada). Con la etapa anterior llena, el botón dice cuál y no se toca.
 */
export function AccionesDelAuto({ lavado, estado, hacer }: { lavado: Lavado; estado: Estado; hacer: Hacer }) {
  const [modo, setModo] = useState<"cerrado" | "abierto" | "anular">("cerrado");
  const destino = etapaAnterior(lavado);
  const volver: PedidoDe<"volverEtapa"> = { tipo: "volverEtapa", datos: { lavadoId: lavado.id } };
  const prueba = destino ? probar(estado, volver) : null;
  const noVuelve = prueba && !prueba.ok ? (prueba.errores.lavado ?? null) : null;

  const alVolver = () => {
    setModo("cerrado");
    hacer(volver, { texto: `${lavado.patente} volvió a ${destino}.` });
  };
  const alAnular = () => {
    setModo("cerrado");
    hacer({ tipo: "anularLavado", datos: { lavadoId: lavado.id } }, { texto: `Lavado de ${lavado.patente} anulado.` });
  };

  if (modo === "cerrado") {
    return (
      <button
        type="button"
        onClick={() => setModo("abierto")}
        aria-expanded={false}
        aria-label={`Más acciones, ${lavado.patente}`}
        className="min-h-8 justify-self-end rounded-[7px] px-2 text-sm text-tinta-suave hover:bg-hundido hover:text-tinta"
      >
        ⋯ Corregir
      </button>
    );
  }

  if (modo === "anular") {
    return (
      <div role="group" aria-label={`Anular ${lavado.patente}`} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[10px] bg-hundido px-3 py-2.5">
        <p className="flex-[1_1_100%] text-sm font-medium">{textoAnular(lavado.patente)}</p>
        <button type="button" onClick={alAnular} className={`${ACCION} boton-secundario text-error`}>
          Sí, anular
        </button>
        <button type="button" autoFocus onClick={() => setModo("cerrado")} className={`${ACCION} text-tinta-suave shadow-[inset_0_0_0_1px_var(--borde)] hover:bg-hundido`}>
          No
        </button>
      </div>
    );
  }

  return (
    <div role="group" aria-label={`Corregir ${lavado.patente}`} className="flex flex-wrap items-center gap-2 rounded-[10px] bg-hundido px-3 py-2.5">
      {destino ? (
        <button
          type="button"
          onClick={alVolver}
          disabled={noVuelve !== null}
          title={noVuelve ?? undefined}
          className={`${ACCION} boton-secundario disabled:opacity-60`}
        >
          {noVuelve ?? `Volver a ${destino}`}
        </button>
      ) : null}
      <button type="button" onClick={() => setModo("anular")} className={`${ACCION} boton-secundario`}>
        Anular
      </button>
      <button
        type="button"
        onClick={() => setModo("cerrado")}
        aria-expanded
        className={`${ACCION} ml-auto text-tinta-suave shadow-[inset_0_0_0_1px_var(--borde)] hover:bg-hundido`}
      >
        Cerrar
      </button>
    </div>
  );
}
