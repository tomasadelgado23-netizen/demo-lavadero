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
    // En el celular, primero lo que espera al encargado (avisos y Listo); el formulario, abajo.
    // En escritorio, el formulario a la izquierda y lo de adentro a la derecha.
    <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-8 xl:grid-cols-[20rem_minmax(0,1fr)] xl:grid-rows-[auto_1fr] xl:gap-y-3">
      {/* En escritorio el local se elige en la barra lateral; acá estaría repetido. */}
      <div className="lg:hidden">
        <Opciones nombre="local" rotulo="Local" opciones={OPCIONES} valor={local} alCambiar={setLocal} />
      </div>
      <div className="space-y-8 xl:col-start-2 xl:row-span-2 xl:row-start-1 bajita:space-y-5">
        <Avisos estado={estado} hacer={hacer} />
        <section aria-labelledby="adentro">
          <h2 id="adentro" className="text-xl font-medium">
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
      <div className="xl:col-start-1">
        <FormularioAuto estado={estado} hacer={hacer} local={local} />
      </div>
    </div>
  );
}
