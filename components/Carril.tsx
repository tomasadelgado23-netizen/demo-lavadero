import { textoCupo } from "@/lib/etapas";
import { estaAtrasado, textoSalida } from "@/lib/salida";
import type { Lavado } from "@/lib/tipos";

/** Una tarjeta de auto en un carril del Mostrador: una lectura y su acción. */
export const TARJETA = "grid min-w-0 grid-cols-1 gap-2 rounded-xl bg-superficie p-3 shadow-[0_0_0_1px_var(--borde)]";

/** «sale 18:30», en ámbar si ya pasó la hora (reunión 16/12, S5). Nada si no dijo a qué hora lo retira. */
export function Salida({ lavado, ahora }: { lavado: Lavado; ahora: number }) {
  const texto = textoSalida(lavado, ahora);
  if (!texto) return null;
  return estaAtrasado(lavado, ahora) ? (
    <span className="rounded-md bg-ambar-suave px-1.5 py-0.5 font-medium text-ambar-texto">{texto}</span>
  ) : (
    <span className="font-medium">{texto}</span>
  );
}

const Flecha = () => (
  <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-tinta-tenue">
    <path d="m9 18 6-6-6-6" />
  </svg>
);

/**
 * Los autos de un paso, el más viejo arriba. En la computadora es una columna
 * (Esperando → Lavando → Secado → Para retirar) que crece con sus autos: baja la
 * página entera y el título de la columna queda arriba mientras se baja; en el
 * celular, la lista de la pestaña elegida (`marco` en falso). Con `cupo`, dice
 * cuántos hay de cuántos entran: «2 de 4» (S4).
 */
export function Carril(props: {
  id: string;
  titulo: string;
  cuenta: number;
  cupo?: number;
  detalle?: string;
  vacio: string;
  sigue?: boolean;
  marco?: boolean;
  children: React.ReactNode;
}) {
  const { id, titulo, cuenta, cupo, detalle, vacio, sigue = false, marco = true, children } = props;
  const lista =
    cuenta === 0 ? (
      <p className="px-1 py-1.5 text-tinta-suave">{vacio}</p>
    ) : (
      <ul aria-labelledby={id} className="grid gap-2">{children}</ul>
    );
  if (!marco) {
    return (
      <section aria-labelledby={id} className="flex-1">
        <h3 id={id} className="sr-only">{titulo}</h3>
        {lista}
      </section>
    );
  }
  return (
    <section aria-labelledby={id} className="flex flex-col rounded-2xl bg-lateral shadow-[0_0_0_1px_var(--borde)]">
      {/* Pegado al borde de arriba de `main`: el tope negativo es su relleno (lg:py-7, bajita:py-5), así no asoman tarjetas encima. */}
      <header className="@container flex min-h-12 items-center gap-2 rounded-t-2xl border-b border-borde bg-lateral px-3.5 py-2 lg:sticky lg:-top-7 lg:z-10 bajita:-top-5">
        <h3 id={id} className="flex shrink-0 items-baseline gap-2 font-titulo text-[1.0625rem] font-semibold">
          {titulo}
          <span className="font-sans text-[0.9375rem] font-normal whitespace-nowrap text-tinta-tenue tabular-nums">{cupo === undefined ? cuenta : textoCupo(cuenta, cupo)}</span>
        </h3>
        {/* Se corta con «…»; si la columna es tan angosta que quedaría una letra, no se ve (la flecha sigue a la derecha). */}
        <span className="ml-auto min-w-0 truncate text-xs text-tinta-tenue tabular-nums @max-[14rem]:invisible">{detalle}</span>
        {sigue ? <Flecha /> : null}
      </header>
      <div className="p-2.5">{lista}</div>
    </section>
  );
}
