import { avisadosHoy, enElLavadero } from "@/lib/consultas";
import { hora, pesos } from "@/lib/formato";
import { LOCALES, nombreLocal, nombreTrabajo } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { AutoAdentro } from "./AutoAdentro";
import { Chapa } from "./Chapa";
import type { Hacer } from "./Demo";
import { FormularioAuto } from "./FormularioAuto";
import { Opciones } from "./Opciones";

const OPCIONES_LOCAL = LOCALES.map((l) => ({ valor: l, texto: nombreLocal(l) }));
const TARJETA = "rounded-2xl bg-superficie shadow-[0_0_0_1px_var(--borde),0_1px_3px_rgb(28_27_25/0.06)]";

/**
 * Lo que hace el encargado, en una sola pantalla: a la izquierda entra el auto,
 * a la derecha lo ve lavándose y, cuando toca Listo, pasa a avisados.
 */
export function PantallaMostrador(props: { estado: Estado; hacer: Hacer; local: LocalId; setLocal: (l: LocalId) => void }) {
  const { estado, hacer, local, setLocal } = props;
  const adentro = enElLavadero(estado, local);
  const avisados = avisadosHoy(estado, local);

  return (
    <div className="mx-auto grid max-w-[90rem] items-start gap-7 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] bajita:gap-5">
      {/* En la computadora el local se elige en la cabecera; acá estaría repetido. */}
      <div className="lg:hidden">
        <Opciones nombre="local" rotulo="Local" opciones={OPCIONES_LOCAL} valor={local} alCambiar={setLocal} />
      </div>

      <section aria-labelledby="entra" className={`@container px-5 pt-5 pb-5 ${TARJETA} bajita:pt-4 bajita:pb-4`}>
        <h2 id="entra" className="text-2xl">
          Entra un auto <span className="font-medium text-tinta-tenue">a {nombreLocal(local)}</span>
        </h2>
        <FormularioAuto estado={estado} hacer={hacer} local={local} alCargar={() => undefined} />
      </section>

      <div className="flex min-w-0 flex-col gap-7 bajita:gap-5">
        <section aria-labelledby="lavando">
          <h2 id="lavando" className="mb-3 flex items-baseline gap-2.5 text-2xl">
            Lavando
            <span className="font-sans text-base font-normal text-tinta-tenue tabular-nums">
              {adentro.length === 1 ? "1 auto" : `${adentro.length} autos`}
            </span>
          </h2>
          {adentro.length === 0 ? (
            <p className={`${TARJETA} px-5 py-6 text-tinta-suave`}>No hay autos adentro. El que cargues a la izquierda aparece acá.</p>
          ) : (
            <ul className={`${TARJETA} divide-y divide-borde px-5`}>
              {adentro.map((l) => (
                <AutoAdentro key={l.id} lavado={l} estado={estado} hacer={hacer} />
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="avisados">
          <h2 id="avisados" className="mb-3 flex items-baseline gap-2.5 text-2xl">
            Avisados hoy
            <span className="font-sans text-base font-normal text-tinta-tenue tabular-nums">{avisados.length}</span>
          </h2>
          {avisados.length === 0 ? (
            <p className="text-tinta-suave">Cuando toques Listo, el auto pasa acá con la hora del aviso.</p>
          ) : (
            <ul className="divide-y divide-borde rounded-2xl bg-lateral px-5 shadow-[0_0_0_1px_var(--borde)]">
              {avisados.slice(0, 4).map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                  <Chapa patente={l.patente} />
                  <span className="min-w-0 flex-1">{nombreTrabajo(l.servicio, l.extras)}</span>
                  <span className="text-tinta-suave tabular-nums">
                    {pesos(l.importe)} · avisado {hora(l.listo ?? l.entro)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {avisados.length > 4 ? (
            <p className="mt-2 text-sm text-tinta-tenue">Y {avisados.length - 4} más.</p>
          ) : null}
        </section>
      </div>
    </div>
  );
}
