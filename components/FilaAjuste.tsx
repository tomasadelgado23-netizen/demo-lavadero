import { useState } from "react";

type Campo = { id: string; rotulo: string; valor: string; ancho?: string; numerico?: boolean; max: number };

/**
 * Un renglón de Ajustes: el nombre a la izquierda y sus campos con «Guardar».
 * `guardar` devuelve el error para mostrar, o `null` si guardó.
 */
export function FilaAjuste(props: { titulo: string; detalle?: string; campos: Campo[]; guardar: (valores: string[]) => string | null }) {
  const { titulo, detalle, campos, guardar } = props;
  const [valores, setValores] = useState(campos.map((c) => c.valor));
  const [error, setError] = useState<string | null>(null);
  const cambio = valores.some((v, i) => v.trim() !== campos[i].valor);
  const idError = `${campos[0].id}-error`;

  const enviar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const problema = guardar(valores);
    setError(problema);
    if (problema) document.getElementById(campos.at(-1)!.id)?.focus();
  };

  return (
    <li className="grid gap-3 py-4 lg:grid-cols-[9rem_minmax(0,1fr)] lg:gap-6">
      <p className="lg:pt-7">
        <span className="font-medium">{titulo}</span>
        {detalle ? <span className="block text-sm text-tinta-suave">{detalle}</span> : null}
      </p>
      <form onSubmit={enviar} noValidate className="flex flex-wrap items-end gap-2">
        {campos.map((c, i) => (
          <div key={c.id} className={`min-w-0 ${c.ancho ?? "flex-1 basis-60"}`}>
            <label htmlFor={c.id} className="mb-1 block text-sm text-tinta-suave">
              {c.rotulo}
            </label>
            <input
              id={c.id}
              name={c.id}
              value={valores[i]}
              onChange={(e) => setValores(valores.map((v, j) => (j === i ? e.target.value : v)))}
              inputMode={c.numerico ? "numeric" : undefined}
              maxLength={c.max}
              autoComplete="off"
              aria-invalid={Boolean(error) && i === campos.length - 1}
              aria-describedby={idError}
              className={`campo ${c.numerico ? "font-mono tabular-nums" : ""}`}
            />
          </div>
        ))}
        <button type="submit" disabled={!cambio} className="boton boton-secundario disabled:opacity-40">
          Guardar
        </button>
        {error ? (
          <p id={idError} className="basis-full text-sm font-medium text-error">
            {error}
          </p>
        ) : null}
      </form>
    </li>
  );
}
