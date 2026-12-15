import { enElLavadero, paraRetirar, renglonParaRetirar } from "@/lib/consultas";
import { pesos } from "@/lib/formato";
import { nombreLocal, trabajoDe } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { AgendaDeHoy } from "./AgendaDeHoy";
import { AutoAdentro } from "./AutoAdentro";
import { Chapa } from "./Chapa";
import type { Hacer } from "./Demo";
import { FormularioAuto } from "./FormularioAuto";

const TARJETA = "rounded-2xl bg-superficie shadow-[0_0_0_1px_var(--borde)]";

/**
 * Lo que hace el encargado, en una sola pantalla: a la izquierda entra el auto,
 * a la derecha lo ve lavándose y, cuando toca Listo, pasa a «Para retirar» hasta que lo cobra.
 * Abajo, la agenda de hoy con los cupos de cada turno (S2).
 */
export function PantallaMostrador(props: { estado: Estado; hacer: Hacer; local: LocalId; verSemana?: () => void }) {
  const { estado, hacer, local, verSemana } = props;
  const adentro = enElLavadero(estado, local);
  const retirar = paraRetirar(estado, local);

  return (
    <div className="mx-auto grid max-w-[90rem] items-start gap-7 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] bajita:gap-5">
      {/* El local se elige al entrar («¿En qué local estás?») y se cambia desde la barra o la cabecera. */}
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

        <section aria-labelledby="para-retirar">
          <h2 id="para-retirar" className="mb-3 flex items-baseline gap-2.5 text-2xl">
            Para retirar
            <span className="font-sans text-base font-normal text-tinta-tenue tabular-nums">{retirar.length}</span>
          </h2>
          {retirar.length === 0 ? (
            <p className="text-tinta-suave">Cuando toques Listo, el auto espera acá hasta que lo cobres.</p>
          ) : (
            <ul className="divide-y divide-borde rounded-2xl bg-lateral px-5 shadow-[0_0_0_1px_var(--borde)]">
              {retirar.slice(0, 4).map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                  <Chapa patente={l.patente} />
                  <span className="min-w-0 flex-1">{trabajoDe(estado, l)}</span>
                  <span className="text-tinta-suave tabular-nums">
                    {pesos(l.importe)} · {renglonParaRetirar(l)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {retirar.length > 4 ? (
            <p className="mt-2 text-sm text-tinta-tenue">Y {retirar.length - 4} más, en Caja → Por cobrar.</p>
          ) : null}
        </section>

        <AgendaDeHoy estado={estado} local={local} verSemana={verSemana} />
      </div>
    </div>
  );
}
