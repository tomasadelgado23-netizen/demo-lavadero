import { useState } from "react";

/** `largo`: un texto que no entra en un renglón («Qué incluye»): se ve entero y el campo crece (QA 23/12, S8). */
type Campo = { id: string; rotulo: string; valor: string; ancho?: string; numerico?: boolean; largo?: boolean; max: number; placeholder?: string };
/** El error para mostrar; con `campo`, el índice del campo que hay que corregir (si no, el último). */
export type ErrorFila = string | { texto: string; campo: number } | null;

/**
 * Un renglón de Ajustes: el nombre a la izquierda y sus campos con «Guardar».
 * `guardar` devuelve el error para mostrar, o `null` si guardó. `accion` es un
 * botón más, como «Dejar de ofrecer», que también puede devolver un error.
 * `atenuada`: lo que no se ofrece, a la vista pero más apagado.
 */
export function FilaAjuste(props: {
  titulo: string;
  detalle?: string;
  campos: Campo[];
  guardar: (valores: string[]) => ErrorFila;
  boton?: string;
  accion?: { texto: string; hacer: () => string | null };
  atenuada?: boolean;
}) {
  const { titulo, detalle, campos, guardar, boton = "Guardar", accion, atenuada = false } = props;
  const [valores, setValores] = useState(campos.map((c) => c.valor));
  const [error, setError] = useState<{ texto: string; campo: number | null } | null>(null);
  const cambio = valores.some((v, i) => v.trim() !== campos[i].valor);
  const idError = `${campos[0].id}-error`;

  const enviar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const problema = guardar(valores);
    if (problema === null) return setError(null);
    const { texto, campo } = typeof problema === "string" ? { texto: problema, campo: campos.length - 1 } : problema;
    setError({ texto, campo });
    document.getElementById(campos[campo].id)?.focus();
  };

  const alternar = () => {
    const problema = accion?.hacer() ?? null;
    setError(problema === null ? null : { texto: problema, campo: null });
  };

  return (
    <li className={`grid gap-3 py-4 lg:grid-cols-[9rem_minmax(0,1fr)] lg:gap-6 ${atenuada ? "opacity-75" : ""}`}>
      <p className="lg:pt-7">
        <span className={`font-medium ${atenuada ? "text-tinta-suave" : ""}`}>{titulo}</span>
        {detalle ? <span className="block text-sm text-tinta-suave">{detalle}</span> : null}
      </p>
      <form onSubmit={enviar} noValidate className="flex flex-wrap items-end gap-2">
        {campos.map((c, i) => (
          <div key={c.id} className={`min-w-0 ${c.ancho ?? "flex-1 basis-60"}`}>
            <label htmlFor={c.id} className="mb-1 block text-sm text-tinta-suave">
              {c.rotulo}
            </label>
            {c.largo ? (
              // Un solo párrafo: Enter guarda, como en los demás campos, y no quedan saltos de línea.
              <textarea
                id={c.id}
                name={c.id}
                value={valores[i]}
                onChange={(e) => setValores(valores.map((v, j) => (j === i ? e.target.value.replace(/\n/g, " ") : v)))}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }}
                rows={3}
                maxLength={c.max}
                placeholder={c.placeholder}
                autoComplete="off"
                aria-invalid={error?.campo === i}
                aria-describedby={idError}
                className="campo h-auto resize-none py-2.5 leading-snug [field-sizing:content]"
              />
            ) : (
              <input
                id={c.id}
                name={c.id}
                value={valores[i]}
                onChange={(e) => setValores(valores.map((v, j) => (j === i ? e.target.value : v)))}
                inputMode={c.numerico ? "numeric" : undefined}
                maxLength={c.max}
                placeholder={c.placeholder}
                autoComplete="off"
                aria-invalid={error?.campo === i}
                aria-describedby={idError}
                className={`campo ${c.numerico ? "font-mono tabular-nums" : ""}`}
              />
            )}
          </div>
        ))}
        <button type="submit" disabled={!cambio} className="boton boton-secundario disabled:opacity-40">
          {boton}
        </button>
        {accion ? (
          <button type="button" onClick={alternar} className="boton text-tinta-suave hover:text-tinta">
            {accion.texto}
          </button>
        ) : null}
        {error ? (
          <p id={idError} className="basis-full text-sm font-medium text-error">
            {error.texto}
          </p>
        ) : null}
      </form>
    </li>
  );
}
