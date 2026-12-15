const ficha = (elegida: boolean) =>
  `flex min-h-11 cursor-pointer items-center justify-center rounded-[10px] px-3 text-center font-medium leading-tight transition-colors ring-inset has-focus-visible:outline-3 has-focus-visible:outline-tinta ${
    elegida ? "bg-hundido ring-2 ring-tinta" : "bg-superficie ring-1 ring-borde hover:bg-hundido"
  }`;

/** Una entre cuatro, a la vista: un toque en vez de abrir un desplegable. */
export function Fichas<T extends string>(props: { nombre: string; valor: T; alCambiar: (v: T) => void; opciones: readonly T[]; texto: (v: T) => string }) {
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
      {props.opciones.map((o) => (
        <label key={o} className={ficha(props.valor === o)}>
          <input type="radio" name={props.nombre} checked={props.valor === o} onChange={() => props.alCambiar(o)} className="sr-only" />
          {props.texto(o)}
        </label>
      ))}
    </div>
  );
}
