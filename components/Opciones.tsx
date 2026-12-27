type Opcion<T extends string | number> = { valor: T; texto: string };

/**
 * Elegir una entre pocas: radios de verdad, sin bordes; la elegida lleva fondo. En el celular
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
    <fieldset className={`flex flex-wrap gap-1 max-sm:min-w-0 ${deADos ? "max-sm:grid max-sm:grid-cols-2" : ""} ${oscuro ? "rounded-[10px] bg-chat p-1" : ""}`}>
      <legend className="sr-only">{rotulo}</legend>
      {opciones.map((o) => (
        <label
          key={o.valor}
          className={`flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-3 text-center whitespace-nowrap transition-colors max-sm:leading-tight max-sm:wrap-break-word max-sm:whitespace-normal lg:min-h-10 has-focus-visible:outline-3 has-focus-visible:outline-tinta ${
            valor === o.valor ? "bg-hundido text-tinta" : "text-tinta-suave hover:text-tinta"
          }`}
        >
          <input type="radio" name={nombre} checked={valor === o.valor} onChange={() => alCambiar(o.valor)} className="sr-only" />
          {o.texto}
        </label>
      ))}
    </fieldset>
  );
}
