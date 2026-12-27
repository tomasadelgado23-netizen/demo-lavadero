/** Pestañas de una sección (Caja, Clientes), sin bordes: la elegida lleva fondo. `cuenta` y `detalle`, solo si se pasan (S5). */
export function Pestanas<T extends string>(props: {
  rotulo: string;
  pestanas: readonly { id: T; texto: string; cuenta?: number; detalle?: string }[];
  activa: T;
  alElegir: (id: T) => void;
}) {
  const { rotulo, pestanas, activa, alElegir } = props;
  return (
    <nav aria-label={rotulo} className="sin-barra -mx-1 mb-5 flex gap-1 overflow-x-auto p-1 bajita:mb-3">
      {pestanas.map((p) => (
        <button
          key={p.id}
          type="button"
          aria-current={activa === p.id ? "page" : undefined}
          onClick={() => alElegir(p.id)}
          className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 whitespace-nowrap transition-colors lg:min-h-10 ${
            activa === p.id ? "bg-hundido text-tinta" : "text-tinta-suave hover:text-tinta"
          }`}
        >
          {p.texto}
          {p.cuenta ? <span className="tabular-nums">{p.cuenta}</span> : null}
          {p.detalle ? <span className="tabular-nums">{p.detalle}</span> : null}
        </button>
      ))}
    </nav>
  );
}
