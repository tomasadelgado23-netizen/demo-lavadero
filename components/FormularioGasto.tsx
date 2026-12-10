import { useState } from "react";
import { cargarGasto, type ResultadoGasto } from "@/lib/acciones";
import { gastosDeHoy } from "@/lib/consultas";
import { hora, pesos } from "@/lib/formato";
import { LOCALES, nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import type { Hacer } from "./Demo";
import { Opciones } from "./Opciones";

type Errores = Extract<ResultadoGasto, { ok: false }>["errores"];
const OPCIONES = LOCALES.map((l) => ({ valor: l, texto: nombreLocal(l) }));

const Error = ({ id, texto }: { id: string; texto?: string }) =>
  texto ? <p id={id} className="mt-1.5 font-medium text-error">{texto}</p> : null;

/** Un gasto se carga en un paso y resta del efectivo de su local. */
export function FormularioGasto({ estado, hacer }: { estado: Estado; hacer: Hacer }) {
  const [local, setLocal] = useState<LocalId>(1);
  const [concepto, setConcepto] = useState("");
  const [monto, setMonto] = useState("");
  const [errores, setErrores] = useState<Errores>({});
  const gastos = gastosDeHoy(estado);

  const enviar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const r = cargarGasto(estado, { local, concepto, monto });
    if (!r.ok) {
      setErrores(r.errores);
      document.getElementById(r.errores.concepto ? "campo-concepto" : "campo-monto")?.focus();
      return;
    }
    const gasto = r.estado.gastos.at(-1);
    hacer(() => r.estado, { texto: `Gasto cargado en ${nombreLocal(local)}: ${pesos(gasto?.monto ?? 0)}.` });
    setConcepto("");
    setMonto("");
    setErrores({});
  };

  return (
    <section aria-labelledby="gastos" className="space-y-4">
      <h2 id="gastos" className="font-cartel text-2xl font-bold">Gastos de hoy</h2>
      <form onSubmit={enviar} noValidate className="space-y-3">
        <Opciones nombre="local-gasto" rotulo="Local del gasto" opciones={OPCIONES} valor={local} alCambiar={setLocal} />
        <div>
          <label htmlFor="campo-concepto" className="mb-1 block font-semibold">En qué</label>
          <input
            id="campo-concepto"
            value={concepto}
            onChange={(e) => setConcepto(e.target.value)}
            placeholder="Ej.: shampoo, viandas"
            maxLength={60}
            autoComplete="off"
            aria-invalid={Boolean(errores.concepto)}
            aria-describedby="error-concepto"
            className="campo"
          />
          <Error id="error-concepto" texto={errores.concepto} />
        </div>
        <div>
          <label htmlFor="campo-monto" className="mb-1 block font-semibold">Cuánto</label>
          <input
            id="campo-monto"
            inputMode="numeric"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            placeholder="$ 0"
            maxLength={12}
            autoComplete="off"
            aria-invalid={Boolean(errores.monto)}
            aria-describedby="error-monto"
            className="campo tabular-nums"
          />
          <Error id="error-monto" texto={errores.monto} />
        </div>
        <button type="submit" className="boton boton-principal w-full text-lg">Cargar gasto</button>
      </form>
      {gastos.length > 0 ? (
        <ul className="divide-y divide-borde border-y border-borde">
          {gastos.map((g) => (
            <li key={g.id} className="flex items-baseline gap-3 py-2.5">
              <span className="min-w-0 flex-1 truncate">{g.concepto}</span>
              <span className="text-tinta-suave tabular-nums">{nombreLocal(g.local)} · {hora(g.hora)}</span>
              <span className="font-semibold tabular-nums">{pesos(g.monto)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
