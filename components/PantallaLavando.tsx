import { enElLavadero } from "@/lib/consultas";
import { nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { AutoAdentro } from "./AutoAdentro";
import type { Hacer } from "./Demo";
import { Opciones } from "./Opciones";
import { OPCIONES_LOCAL } from "./PantallaCargar";

/** Los autos que están adentro, cada uno con su Listo. */
export function PantallaLavando(props: {
  estado: Estado;
  hacer: Hacer;
  local: LocalId;
  setLocal: (l: LocalId) => void;
  irACargar: () => void;
}) {
  const { estado, hacer, local, setLocal, irACargar } = props;
  const adentro = enElLavadero(estado, local);

  return (
    <section aria-labelledby="adentro" className="mx-auto max-w-4xl">
      <div className="mb-5 lg:hidden">
        <Opciones nombre="local" rotulo="Local" opciones={OPCIONES_LOCAL} valor={local} alCambiar={setLocal} />
      </div>
      <h2 id="adentro" className="text-xl font-medium">
        Lavando en {nombreLocal(local)} <span className="text-tinta-suave">({adentro.length})</span>
      </h2>
      {adentro.length === 0 ? (
        <div className="mt-5 border-t-2 border-tinta pt-4">
          <p className="text-tinta-suave">No hay autos adentro. El próximo que cargues aparece acá.</p>
          <button type="button" onClick={irACargar} className="boton boton-secundario mt-4">Cargar auto</button>
        </div>
      ) : (
        <ul className="mt-5 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde">
          {adentro.map((l) => (
            <AutoAdentro key={l.id} lavado={l} estado={estado} hacer={hacer} />
          ))}
        </ul>
      )}
    </section>
  );
}
