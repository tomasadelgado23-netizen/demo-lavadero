/** Una tarjeta de auto en un carril del Mostrador: una lectura y su acción. */
export const TARJETA = "grid gap-2 rounded-xl bg-superficie p-3 shadow-[0_0_0_1px_var(--borde)]";

const Flecha = () => (
  <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-tinta-tenue">
    <path d="m9 18 6-6-6-6" />
  </svg>
);

/**
 * Los autos de un paso, el más viejo arriba. En la computadora es una columna
 * (Esperando → Lavando → Para retirar) que se desplaza sola si son muchos; en el
 * celular, la lista de la pestaña elegida (`marco` en falso).
 */
export function Carril(props: {
  id: string;
  titulo: string;
  cuenta: number;
  detalle?: string;
  vacio: string;
  sigue?: boolean;
  marco?: boolean;
  children: React.ReactNode;
}) {
  const { id, titulo, cuenta, detalle, vacio, sigue = false, marco = true, children } = props;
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
    <section aria-labelledby={id} className="flex min-h-0 flex-col rounded-2xl bg-lateral shadow-[0_0_0_1px_var(--borde)]">
      <header className="flex min-h-12 items-center gap-2 border-b border-borde px-3.5 py-2">
        <h3 id={id} className="flex items-baseline gap-2 font-titulo text-[1.0625rem] font-semibold">
          {titulo}
          <span className="font-sans text-[0.9375rem] font-normal text-tinta-tenue tabular-nums">{cuenta}</span>
        </h3>
        <span className="ml-auto truncate text-xs text-tinta-tenue tabular-nums">{detalle}</span>
        {sigue ? <Flecha /> : null}
      </header>
      <div className="sin-barra min-h-0 flex-1 overflow-y-auto p-2.5">{lista}</div>
    </section>
  );
}
