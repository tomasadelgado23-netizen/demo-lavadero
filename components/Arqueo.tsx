import { useState } from "react";
import { arquear } from "@/lib/acciones";
import { cierreDelDia, type CierreLocal } from "@/lib/consultas";
import { hora, pesos } from "@/lib/formato";
import { nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import type { Hacer } from "./Demo";

/** El encargado cuenta el efectivo de su local y ve si coincide con lo esperado. */
export function Arqueo({ estado, local, hacer }: { estado: Estado; local: LocalId; hacer: Hacer }) {
  return (
    <section aria-labelledby="arqueo">
      <h2 id="arqueo" className="text-xl font-medium">Contar la caja</h2>
      <p className="mt-1 text-tinta-suave">El efectivo de {nombreLocal(local)}, sin el fondo para dar cambio.</p>
      <ul className="mt-5 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde">
        {cierreDelDia(estado).locales.filter((l) => l.local === local).map((l) => (
          <RenglonArqueo key={l.local} caja={l} estado={estado} hacer={hacer} />
        ))}
      </ul>
    </section>
  );
}

function RenglonArqueo({ caja, estado, hacer }: { caja: CierreLocal; estado: Estado; hacer: Hacer }) {
  const [contando, setContando] = useState(false);
  const [contado, setContado] = useState("");
  const [nota, setNota] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [errorNota, setErrorNota] = useState<string | undefined>();
  const { local, enCaja, arqueo } = caja;
  const id = `arqueo-${local}`;

  const guardar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const r = arquear(estado, { local, contado, nota });
    if (!r.ok) {
      setError(r.errores.contado);
      setErrorNota(r.errores.nota);
      document.getElementById(r.errores.contado ? `${id}-contado` : `${id}-nota`)?.focus();
      return;
    }
    hacer(() => r.estado, { texto: `Caja de ${nombreLocal(local)} contada: ${pesos(r.estado.arqueos.at(-1)?.contado ?? 0)}.` });
    setContando(false);
    setContado("");
    setNota("");
    setError(undefined);
    setErrorNota(undefined);
  };

  return (
    // Como los renglones de los formularios: el local a la izquierda, lo que se hace a la derecha.
    <li className="grid grid-cols-[minmax(0,1fr)] gap-3 py-4 lg:grid-cols-[9rem_minmax(0,1fr)] lg:gap-6 bajita:py-3">
      <p className={`flex items-baseline justify-between gap-3 lg:block ${arqueo && !contando ? "lg:pt-2" : "lg:pt-6"}`}>
        <span className="font-medium">{nombreLocal(local)}</span>
        <span className="block text-tinta-suave">
          Esperado <span className="font-mono text-tinta tabular-nums">{pesos(enCaja)}</span>
        </span>
      </p>

      {arqueo && !contando ? (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 lg:pt-2">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="flex flex-wrap items-baseline gap-x-4">
              <span className="text-tinta-suave">
                Contado a las {hora(arqueo.hora)}: <span className="font-mono text-tinta tabular-nums">{pesos(arqueo.contado)}</span>
              </span>
              <span className={`font-mono font-medium tabular-nums ${arqueo.diferencia === 0 ? "text-listo" : "text-error"}`}>
                {arqueo.diferencia === 0
                  ? "Coincide"
                  : `${arqueo.diferencia < 0 ? "Faltan" : "Sobran"} ${pesos(Math.abs(arqueo.diferencia))}`}
              </span>
            </p>
            {arqueo.nota ? <p className="break-words text-tinta-suave">{arqueo.nota}</p> : null}
            {arqueo.cambioDespues ? (
              <p className="text-error">Se cobró o se gastó en efectivo después de contar. Volvé a contar.</p>
            ) : null}
          </div>
          <button type="button" onClick={() => setContando(true)} className="boton boton-secundario">
            Volver a contar
          </button>
        </div>
      ) : (
        <form onSubmit={guardar} noValidate className="grid gap-2 sm:grid-cols-[11rem_minmax(0,1fr)_auto] sm:items-start">
          <div>
            <label htmlFor={`${id}-contado`} className="mb-1 block text-sm text-tinta-suave">Efectivo contado</label>
            <input
              id={`${id}-contado`}
              name="contado"
              inputMode="numeric"
              value={contado}
              onChange={(e) => setContado(e.target.value)}
              placeholder="$ 0"
              maxLength={12}
              autoComplete="off"
              aria-invalid={Boolean(error)}
              aria-describedby={`${id}-error`}
              className="campo font-mono tabular-nums"
            />
            {error ? <p id={`${id}-error`} className="mt-1.5 text-sm font-medium text-error">{error}</p> : null}
          </div>
          <div>
            <label htmlFor={`${id}-nota`} className="mb-1 block text-sm text-tinta-suave">Nota, si no coincide</label>
            <input
              id={`${id}-nota`}
              name="nota"
              value={nota}
              onChange={(e) => {
                setNota(e.target.value);
                setErrorNota(undefined);
              }}
              placeholder="Ej.: faltó cambio"
              maxLength={80}
              autoComplete="off"
              aria-invalid={Boolean(errorNota)}
              aria-describedby={`${id}-error-nota`}
              className="campo"
            />
            {errorNota ? <p id={`${id}-error-nota`} className="mt-1.5 text-sm font-medium text-error">{errorNota}</p> : null}
          </div>
          <div className="flex gap-2 sm:pt-6">
            {arqueo ? (
              <button type="button" onClick={() => { setContando(false); setError(undefined); setErrorNota(undefined); }} className="boton shrink-0 px-3 text-tinta-suave hover:text-tinta">
                Cancelar
              </button>
            ) : null}
            <button type="submit" className="boton boton-secundario flex-1 whitespace-nowrap">Guardar</button>
          </div>
        </form>
      )}
    </li>
  );
}
