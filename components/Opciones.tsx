type Opcion<T extends string | number> = { valor: T; texto: string };

/**
 * Elegir una entre pocas: radios de verdad, con blancos grandes. En el celular
 * los textos cortan el renglón y, si son cuatro o más y largos, van de a dos (QA final, S5).
 */
export function Opciones<T extends string | number>(props: {
  nombre: string;
  rotulo: string;
  opciones: readonly Opcion<T>[];
  valor: T;
  alCambiar: (valor: T) => void;
  oscuro?: boolean;
}) {
  const { nombre, rotulo, opciones, valor, alCambiar, oscuro = false } = props;
  const deADos = opciones.length >= 4 && opciones.some((o) => o.texto.length > 8);
  return (
    <fieldset className={`flex max-sm:min-w-0 ${deADos ? "max-sm:grid max-sm:grid-cols-2" : ""} rounded-[10px] p-1 ${oscuro ? "bg-chat" : "bg-lateral ring-1 ring-borde ring-inset"}`}>
      <legend className="sr-only">{rotulo}</legend>
      {opciones.map((o) => (
        <label
          key={o.valor}
          className={`flex min-h-11 lg:min-h-9 flex-1 cursor-pointer items-center justify-center rounded-md px-3 transition-colors text-center font-medium whitespace-nowrap max-sm:px-2 max-sm:leading-tight max-sm:wrap-break-word max-sm:whitespace-normal has-focus-visible:outline-3 has-focus-visible:outline-tinta ${
            valor === o.valor
              ? "bg-hundido text-tinta shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]"
              : "text-tinta-suave hover:text-tinta"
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
