import { porCobrarDe, sinCobrar } from "@/lib/consultas";
import { pesos } from "@/lib/formato";
import { trabajoDe } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { Cobrados } from "./CobradosHoy";
import type { Hacer } from "./Demo";
import { FilaPorCobrar } from "./FilaPorCobrar";
import { useCobro } from "./usarCobro";

/** Los autos terminados que todavía no pagaron, el más viejo arriba: «Cobrar» y cómo pagó. */
export function PorCobrar({ estado, local, hacer }: { estado: Estado; local: LocalId; hacer: Hacer }) {
  const lista = sinCobrar(estado, local);
  const { autos, total } = porCobrarDe(estado, local);
  const { abierta, abrir, cobrarUno } = useCobro(hacer);

  return (
    <div className="space-y-8">
      <section aria-labelledby="por-cobrar">
        {/* En el celular la pestaña ya dice cuántos y cuánto: el título queda para el lector de pantalla y entran 4 autos a 360×640 (T9). */}
        <h2 id="por-cobrar" className="text-xl font-medium max-sm:sr-only">
          Por cobrar{" "}
          <span className="text-tinta-suave tabular-nums">
            ({autos}){autos > 0 ? ` · ${pesos(total)}` : ""}
          </span>
        </h2>
        <p className="mt-1 text-tinta-suave max-sm:mt-0 max-sm:text-sm">El más viejo arriba. Tocá «Cobrar» y cómo pagó.</p>
        {lista.length === 0 ? (
          <p className="mt-4 border-t-2 border-tinta pt-4 text-tinta-suave">Todo lo terminado hoy ya está cobrado.</p>
        ) : (
          <ul className="mt-4 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde">
            {lista.map((l) => (
              <FilaPorCobrar
                key={l.id}
                lavado={l}
                trabajo={trabajoDe(estado, l)}
                abierta={abierta === l.id}
                alAbrir={(ev) => abrir(ev, l.id)}
                alCobrar={(ev, m) => cobrarUno(ev, l, m)}
              />
            ))}
          </ul>
        )}
      </section>
      <Cobrados estado={estado} local={local} hacer={hacer} />
    </div>
  );
}
