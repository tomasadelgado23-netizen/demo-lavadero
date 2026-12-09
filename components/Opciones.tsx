type Opcion<T extends string | number> = { valor: T; texto: string };

/** Elegir una entre pocas: radios de verdad, con blancos grandes. */
export function Opciones<T extends string | number>(props: {
  nombre: string;
  rotulo: string;
  opciones: readonly Opcion<T>[];
  valor: T;
  alCambiar: (valor: T) => void;
  oscuro?: boolean;
}) {
  const { nombre, rotulo, opciones, valor, alCambiar, oscuro = false } = props;
  return (
    <fieldset className={`flex rounded-lg p-1 ${oscuro ? "bg-tinta" : "bg-hundido"}`}>
      <legend className="sr-only">{rotulo}</legend>
      {opciones.map((o) => (
        <label
          key={o.valor}
          className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-md px-3 text-center font-semibold whitespace-nowrap has-focus-visible:outline-3 has-focus-visible:outline-petroleo-claro ${
            valor === o.valor
              ? oscuro ? "bg-sobre-petroleo text-tinta" : "bg-superficie text-tinta shadow-sm"
              : oscuro ? "text-sobre-petroleo" : "text-tinta-suave"
          }`}
        >
          <input
            type="radio"
            name={nombre}
            checked={valor === o.valor}
            onChange={() => alCambiar(o.valor)}
            className="sr-only"
          />
          {o.texto}
        </label>
      ))}
    </fieldset>
  );
}
