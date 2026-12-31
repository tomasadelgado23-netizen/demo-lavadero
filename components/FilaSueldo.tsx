import { quePago, type Movimiento } from "@/lib/consultas";
import { hora, pesos } from "@/lib/formato";
import { nombreMedio } from "@/lib/negocio";
import { Fila } from "./FilasCaja";
import { MenuDeFila } from "./MenuDeFila";

/** Un sueldo pagado hoy (sueldos, S4). Se corrige y se anula como un gasto (S5). */
export function FilaSueldo({ mov, editar, anular }: { mov: Extract<Movimiento, { tipo: "sueldo" }>; editar: () => void; anular: () => void }) {
  const { gasto: g } = mov;
  const { empleado } = g.sueldo;
  return (
    <li>
      <Fila
        texto={empleado}
        debajo={`Sueldo, ${quePago(g)}`}
        titulo={`Sueldo, ${quePago(g)}, ${hora(g.hora)}`}
        dato={<span className="text-tinta-suave">{nombreMedio(g.medio)}</span>}
        monto={`−${pesos(g.monto)}`}
        accion={
          <MenuDeFila
            rotulo={`Opciones de ${empleado}`}
            opciones={[
              { texto: "Editar", hacer: editar },
              { texto: "Anular", hacer: anular, confirmar: { si: "Sí, anular", no: "No anular" } },
            ]}
          />
        }
      />
    </li>
  );
}
