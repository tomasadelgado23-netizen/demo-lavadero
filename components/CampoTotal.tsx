import { pesos } from "@/lib/formato";
import { leerPrecio } from "@/lib/pesos";
import { Error } from "./ErrorDeCampo";

/**
 * El total, que se calcula solo y se puede escribir a mano (cola-y-carga, S4).
 * `valor`: el que va si nadie escribe. `lista`: el calculado, para volver si
 * difiere. `escrito`: lo escrito a mano (`undefined`: nada).
 */
export function CampoTotal(props: {
  id: string;
  valor: number;
  lista: number;
  escrito: string | undefined;
  setEscrito: (valor: string | undefined) => void;
  error?: string;
}) {
  const { id, valor, lista, escrito, setEscrito, error } = props;
  const leido = escrito === undefined ? null : leerPrecio(escrito);
  const difiere = leido === null ? valor !== lista : !leido.ok || leido.pesos !== lista;
  const volver = () => {
    setEscrito(valor === lista ? undefined : pesos(lista));
    // El botón se va: el foco sigue en el campo.
    document.getElementById(id)?.focus();
  };
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <label htmlFor={id}>Total</label>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          maxLength={16}
          value={escrito ?? pesos(valor)}
          onChange={(e) => setEscrito(e.target.value)}
          onBlur={() => {
            if (leido?.ok) setEscrito(pesos(leido.pesos));
          }}
          aria-invalid={Boolean(error)}
          aria-describedby={`error-${id}`}
          className="campo min-h-12 w-42 text-[1.625rem] font-semibold tabular-nums"
        />
        {difiere ? (
          <span className="flex flex-wrap items-center gap-x-3 text-tinta-suave tabular-nums">
            De lista {pesos(lista)}
            <button type="button" onClick={volver} className="min-h-11 text-tinta hover:text-tinta-hover">Volver al de lista</button>
          </span>
        ) : null}
      </div>
      <Error id={`error-${id}`} texto={error} />
    </div>
  );
}
