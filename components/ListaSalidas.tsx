import { porSalida } from "@/lib/salida";
import type { Estado, LocalId } from "@/lib/tipos";
import type { AbrirHoja } from "./HojaDelAuto";
import { FilaDelAuto } from "./TarjetaDelAuto";
import type { Hacer } from "./tipos-app";

/** «Por hora» (reunión 16/12, S5): los autos que siguen adentro, del que se retira antes al que más tarde; sin hora, al final y por llegada. */
export function ListaSalidas({ estado, local, hacer, abrir }: { estado: Estado; local: LocalId; hacer: Hacer; abrir: AbrirHoja }) {
  const lista = porSalida(estado, local);
  if (lista.length === 0) return <p className="text-tinta-suave">Sin autos</p>;
  return (
    <ul aria-label="Autos por hora de salida" className="-mx-3">
      {lista.map(({ lavado }) => <FilaDelAuto key={lavado.id} lavado={lavado} estado={estado} hacer={hacer} abrir={abrir} />)}
    </ul>
  );
}
