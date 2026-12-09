import { enElLavadero } from "@/lib/consultas";
import { LOCALES, nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { AutoAdentro } from "./AutoAdentro";
import { Avisos } from "./Avisos";
import type { Hacer } from "./Demo";
import { FormularioAuto } from "./FormularioAuto";
import { Opciones } from "./Opciones";

const OPCIONES = LOCALES.map((l) => ({ valor: l, texto: nombreLocal(l) }));

export function PantallaAutos(props: {
  estado: Estado;
  hacer: Hacer;
  local: LocalId;
  setLocal: (l: LocalId) => void;
}) {
  const { estado, hacer, local, setLocal } = props;
  const adentro = enElLavadero(estado, local);

  return (
    <div className="mx-auto grid max-w-5xl gap-x-8 gap-y-8 xl:grid-cols-[22rem_minmax(0,1fr)]">
      <div className="space-y-5 bajita:space-y-3">
        <Opciones nombre="local" rotulo="Local" opciones={OPCIONES} valor={local} alCambiar={setLocal} />
        <FormularioAuto estado={estado} hacer={hacer} local={local} />
      </div>
      <div className="space-y-8 bajita:space-y-5">
        <Avisos estado={estado} hacer={hacer} />
        <section aria-labelledby="adentro">
          <h2 id="adentro" className="font-cartel text-2xl font-bold">
            Lavando en {nombreLocal(local)} <span className="text-tinta-suave">({adentro.length})</span>
          </h2>
          {adentro.length === 0 ? (
            <p className="mt-2 text-tinta-suave">No hay autos adentro. El próximo que cargues aparece acá.</p>
          ) : (
            <ul className="mt-2 divide-y divide-borde border-y border-borde">
              {adentro.map((l) => (
                <AutoAdentro key={l.id} lavado={l} estado={estado} hacer={hacer} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
