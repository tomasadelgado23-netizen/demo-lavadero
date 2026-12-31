const ficha = (elegida: boolean) =>
  // `relative`: el radio invisible queda adentro; si no, al enfocarlo la hoja se corre en el celular.
  `relative flex min-h-11 cursor-pointer items-center justify-center rounded-[10px] bg-hundido px-3 text-center leading-tight transition-colors hover:bg-hundido-hover has-focus-visible:outline-3 has-focus-visible:outline-tinta ${
    elegida ? "ring-2 ring-tinta ring-inset" : ""
  }`;

/** Una entre pocas, a la vista: un toque en vez de abrir un desplegable. */
export function Fichas<T extends string | number>(props: { nombre: string; valor: T; alCambiar: (v: T) => void; opciones: readonly T[]; texto: (v: T) => string }) {
  return (
    <div className={`grid grid-cols-2 gap-1.5 ${props.opciones.length > 2 ? "md:grid-cols-4" : ""}`}>
      {props.opciones.map((o) => (
        <label key={o} className={ficha(props.valor === o)}>
          <input type="radio" name={props.nombre} checked={props.valor === o} onChange={() => props.alCambiar(o)} className="sr-only" />
          {props.texto(o)}
        </label>
      ))}
    </div>
  );
}
