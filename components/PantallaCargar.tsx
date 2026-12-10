import { LOCALES, nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import type { Hacer } from "./Demo";
import { FormularioAuto } from "./FormularioAuto";
import { Opciones } from "./Opciones";

export const OPCIONES_LOCAL = LOCALES.map((l) => ({ valor: l, texto: nombreLocal(l) }));

/** La carga ocupa la pantalla entera: un renglón por dato, como en Meca. */
export function PantallaCargar(props: {
  estado: Estado;
  hacer: Hacer;
  local: LocalId;
  setLocal: (l: LocalId) => void;
  alCargar: () => void;
}) {
  const { estado, hacer, local, setLocal, alCargar } = props;
  return (
    <section aria-labelledby="cargar" className="mx-auto max-w-4xl">
      {/* En la computadora el local se elige en la barra lateral; acá estaría repetido. */}
      <div className="mb-5 lg:hidden">
        <Opciones nombre="local" rotulo="Local" opciones={OPCIONES_LOCAL} valor={local} alCambiar={setLocal} />
      </div>
      <h2 id="cargar" className="text-xl font-medium">
        Cargar auto <span className="text-tinta-suave">en {nombreLocal(local)}</span>
      </h2>
      <p className="mt-1 mb-5 text-tinta-suave bajita:mb-3">Cuando esté listo, lo marcás en Lavando y al cliente le llega el aviso.</p>
      <FormularioAuto estado={estado} hacer={hacer} local={local} alCargar={alCargar} />
    </section>
  );
}
