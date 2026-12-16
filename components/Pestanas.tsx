/** Pestañas de una sección (Caja, Clientes). El número dice lo que hay o lo que falta; `detalle`, cuánto suma (S5). */
export function Pestanas<T extends string>(props: {
  rotulo: string;
  pestanas: readonly { id: T; texto: string; cuenta?: number; detalle?: string }[];
  activa: T;
  alElegir: (id: T) => void;
}) {
  const { rotulo, pestanas, activa, alElegir } = props;
  return (
    <nav aria-label={rotulo} className="sin-barra -mx-1 mb-6 flex gap-1 overflow-x-auto border-b border-borde px-1 max-sm:gap-0 bajita:mb-4">
      {pestanas.map((p) => (
        <button
          key={p.id}
          type="button"
          aria-current={activa === p.id ? "page" : undefined}
          onClick={() => alElegir(p.id)}
          className={`-mb-px flex min-h-11 shrink-0 items-center gap-1.5 border-b-2 px-3 whitespace-nowrap transition-colors max-sm:gap-1 max-sm:px-1 max-sm:text-sm ${
            activa === p.id ? "border-tinta text-tinta" : "border-transparent text-tinta-suave hover:text-tinta"
          }`}
        >
          {p.texto}
          {p.cuenta ? <span className="font-mono text-sm text-tinta-tenue tabular-nums">{p.cuenta}</span> : null}
          {p.detalle ? (
            <>
              <span aria-hidden className="text-sm text-tinta-tenue">·</span>
              <span className="font-mono text-sm text-tinta-suave tabular-nums">{p.detalle}</span>
            </>
          ) : null}
        </button>
      ))}
    </nav>
  );
}
