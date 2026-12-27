import type { Movimiento } from "@/lib/consultas";
import { tipoDeGasto } from "@/lib/consultas/caja";
import { hora, pesos } from "@/lib/formato";
import { CATEGORIAS, nombreMedio } from "@/lib/negocio";
import { Fila } from "./FilasCaja";
import { MenuDeFila } from "./MenuDeFila";

type Props = {
  mov: Extract<Movimiento, { tipo: "gasto" }>;
  /** Uno de los dos locales lo corrige solo el dueño (QA final, S2). */
  corregible: boolean;
  editar: () => void;
  anular: () => void;
};

/** Un gasto de hoy. «Anular» pregunta antes, porque no se deshace. El de los dos locales lo dice: no sale de la caja (S33). */
export function FilaGasto({ mov, corregible, editar, anular }: Props) {
  const { gasto: g, conjunto } = mov;
  const medio = nombreMedio(g.medio);
  return (
    <li>
      <Fila
        texto={g.concepto}
        titulo={`${CATEGORIAS[g.categoria].nombre}, ${tipoDeGasto(g) === "fijo" ? "costo fijo" : "del día"}, ${hora(g.hora)}`}
        dato={
          <span className="text-tinta-suave" title={conjunto ? "No sale de ninguna caja" : undefined}>
            {conjunto ? `${medio}, de los dos locales` : medio}
          </span>
        }
        monto={`−${pesos(g.monto)}`}
        accion={
          corregible ? (
            <MenuDeFila
              rotulo={`Opciones de ${g.concepto}`}
              opciones={[
                { texto: "Editar", hacer: editar },
                { texto: "Anular", hacer: anular, confirmar: { si: "Sí, anular", no: "No anular" } },
              ]}
            />
          ) : (
            // El lugar del «⋯», para que los montos queden en la misma columna.
            <span className="size-11" />
          )
        }
      />
    </li>
  );
}
