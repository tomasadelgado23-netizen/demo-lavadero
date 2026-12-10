import { useState } from "react";
import { arquear } from "@/lib/acciones";
import { cierreDelDia, type CierreLocal } from "@/lib/consultas";
import { hora, pesos } from "@/lib/formato";
import { nombreLocal } from "@/lib/negocio";
import type { Estado } from "@/lib/tipos";
import type { Hacer } from "./Demo";

/** El encargado cuenta el efectivo de cada local y ve si coincide con lo esperado. */
export function Arqueo({ estado, hacer }: { estado: Estado; hacer: Hacer }) {
  return (
    <section aria-labelledby="arqueo">
      <h2 id="arqueo" className="text-xl font-medium">Contar la caja</h2>
      <p className="mt-1 text-tinta-suave">El efectivo, sin el fondo para dar cambio</p>
      <div className="mt-3 grid gap-3 2xl:grid-cols-2">
        {cierreDelDia(estado).locales.map((l) => (
          <TarjetaArqueo key={l.local} caja={l} estado={estado} hacer={hacer} />
        ))}
      </div>
    </section>
  );
}

function TarjetaArqueo({ caja, estado, hacer }: { caja: CierreLocal; estado: Estado; hacer: Hacer }) {
  const [contando, setContando] = useState(false);
  const [contado, setContado] = useState("");
  const [nota, setNota] = useState("");
  const [error, setError] = useState<string | undefined>();
  const { local, enCaja, arqueo } = caja;
  const id = `arqueo-${local}`;

  const guardar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const r = arquear(estado, { local, contado, nota });
    if (!r.ok) {
      setError(r.errores.contado);
      document.getElementById(`${id}-contado`)?.focus();
      return;
    }
    hacer(() => r.estado, { texto: `Caja de ${nombreLocal(local)} contada: ${pesos(Number(contado.replace(/\D/g, "")))}.` });
    setContando(false);
    setContado("");
    setNota("");
    setError(undefined);
  };

  return (
    <div className="rounded-2xl bg-superficie px-5 py-4 ring-1 ring-borde ring-inset">
      <p className="flex items-baseline justify-between gap-3">
        <span className="font-medium">{nombreLocal(local)}</span>
        <span className="text-sm text-tinta-suave">
          Esperado <span className="font-mono text-tinta tabular-nums">{pesos(enCaja)}</span>
        </span>
      </p>

      {arqueo && !contando ? (
        <div className="mt-3 space-y-1.5">
          <p className="flex justify-between text-sm">
            <span className="text-tinta-suave">Contado a las {hora(arqueo.hora)}</span>
            <span className="font-mono tabular-nums">{pesos(arqueo.contado)}</span>
          </p>
          <p className="flex justify-between font-medium">
            <span>Diferencia</span>
            <span className={`font-mono tabular-nums ${arqueo.diferencia === 0 ? "text-listo" : "text-error"}`}>
              {arqueo.diferencia === 0
                ? "Coincide"
                : `${arqueo.diferencia < 0 ? "Faltan" : "Sobran"} ${pesos(Math.abs(arqueo.diferencia))}`}
            </span>
          </p>
          {arqueo.nota ? <p className="text-sm text-tinta-suave">{arqueo.nota}</p> : null}
          {arqueo.cambioDespues ? (
            <p className="text-sm text-error">Se cobró o se gastó en efectivo después de contar. Volvé a contar.</p>
          ) : null}
          <button type="button" onClick={() => setContando(true)} className="boton boton-claro mt-2 w-full">
            Volver a contar
          </button>
        </div>
      ) : (
        <form onSubmit={guardar} noValidate className="mt-3 space-y-2.5">
          <div>
            <label htmlFor={`${id}-contado`} className="mb-1 block text-sm font-medium">Efectivo contado</label>
            <input
              id={`${id}-contado`}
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
            <label htmlFor={`${id}-nota`} className="mb-1 block text-sm font-medium">Nota, si no coincide</label>
            <input
              id={`${id}-nota`}
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              placeholder="Ej.: faltó cambio"
              maxLength={80}
              autoComplete="off"
              className="campo"
            />
          </div>
          <button type="submit" className="boton boton-claro w-full">Guardar lo contado</button>
        </form>
      )}
    </div>
  );
}
