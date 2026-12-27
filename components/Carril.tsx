/**
 * Los autos de un paso. En la computadora es una columna que crece con sus
 * autos: baja la página entera y el título queda arriba mientras se baja; en el
 * celular, la lista de la pestaña elegida (`marco` en falso). `lleno`: cuántos
 * hay de cuántos entran, solo cuando no queda lugar.
 */
export function Carril(props: { id: string; titulo: string; cuenta: number; lleno?: string | null; marco?: boolean; children: React.ReactNode }) {
  const { id, titulo, cuenta, lleno, marco = true, children } = props;
  return (
    <section aria-labelledby={id} className="min-w-0">
      <header className={`flex items-baseline justify-between gap-2 ${marco ? "bg-fondo pb-3 lg:sticky lg:-top-7 lg:z-10 lg:pt-1 bajita:-top-5" : "px-1 pb-2 empty:hidden"}`}>
        <h2 id={id} className={marco ? "text-[1.0625rem]" : "sr-only"}>{titulo}</h2>
        {lleno ? <span title={lleno} className="ml-auto text-[0.9375rem] text-tinta-suave">Lleno</span> : null}
      </header>
      {cuenta === 0 ? <p className="text-tinta-suave">Sin autos</p> : <ul aria-labelledby={id} className="grid gap-2">{children}</ul>}
    </section>
  );
}
