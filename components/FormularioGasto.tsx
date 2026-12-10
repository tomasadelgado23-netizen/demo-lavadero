import { Fragment, useState } from "react";
import { cargarGasto, type ResultadoGasto } from "@/lib/acciones";
import { cierreDelDia, gastosDeHoy } from "@/lib/consultas";
import { hora, pesos } from "@/lib/formato";
import { CATEGORIAS, CATEGORIAS_EN_ORDEN, LOCALES, MEDIOS, MEDIOS_EN_ORDEN, nombreLocal } from "@/lib/negocio";
import type { CategoriaId, Estado, LocalId, MedioId } from "@/lib/tipos";
import type { Hacer } from "./Demo";
import { Opciones } from "./Opciones";

type Errores = Extract<ResultadoGasto, { ok: false }>["errores"];
const OPCIONES = LOCALES.map((l) => ({ valor: l, texto: nombreLocal(l) }));

const Error = ({ id, texto }: { id: string; texto?: string }) =>
  texto ? <p id={id} className="mt-1.5 font-medium text-error">{texto}</p> : null;

/** Desplegable nativo: rápido con teclado y sin ocupar ancho. */
function Elegir<T extends string>(props: { id: string; rotulo: string; valor: T; alCambiar: (v: T) => void; opciones: readonly T[]; nombre: (v: T) => string }) {
  return (
    <div className="min-w-0">
      <label htmlFor={props.id} className="mb-1 block font-medium">{props.rotulo}</label>
      <select id={props.id} name={props.id} value={props.valor} onChange={(e) => props.alCambiar(e.target.value as T)} className="campo">
        {props.opciones.map((o) => (
          <option key={o} value={o}>{props.nombre(o)}</option>
        ))}
      </select>
    </div>
  );
}

/** Un gasto se carga en un paso. Solo el de efectivo resta de la caja de su local. */
export function FormularioGasto({ estado, hacer }: { estado: Estado; hacer: Hacer }) {
  const [local, setLocal] = useState<LocalId>(1);
  const [concepto, setConcepto] = useState("");
  const [monto, setMonto] = useState("");
  const [medio, setMedio] = useState<MedioId>("efectivo");
  const [categoria, setCategoria] = useState<CategoriaId>("insumos");
  const [errores, setErrores] = useState<Errores>({});
  const gastos = gastosDeHoy(estado);
  const { porCategoria } = cierreDelDia(estado);
  const categorias = CATEGORIAS_EN_ORDEN.filter((k) => porCategoria[k] > 0);

  const enviar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const r = cargarGasto(estado, { local, concepto, monto, medio, categoria });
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
      <h2 id="gastos" className="text-xl font-medium">Gastos de hoy</h2>
      <form onSubmit={enviar} noValidate className="space-y-3">
        <Opciones nombre="local-gasto" rotulo="Local del gasto" opciones={OPCIONES} valor={local} alCambiar={setLocal} />
        <div>
          <label htmlFor="campo-concepto" className="mb-1 block font-medium">En qué</label>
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
          <label htmlFor="campo-monto" className="mb-1 block font-medium">Cuánto</label>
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
            className="campo font-mono tabular-nums"
          />
          <Error id="error-monto" texto={errores.monto} />
        </div>
        <div className="grid grid-cols-[3fr_2fr] gap-3">
          <Elegir id="campo-medio" rotulo="Pagado con" valor={medio} alCambiar={setMedio} opciones={MEDIOS_EN_ORDEN} nombre={(m) => MEDIOS[m].nombre} />
          <Elegir id="campo-categoria" rotulo="Tipo" valor={categoria} alCambiar={setCategoria} opciones={CATEGORIAS_EN_ORDEN} nombre={(c) => CATEGORIAS[c].nombre} />
        </div>
        <button type="submit" className="boton boton-claro w-full text-lg">Cargar gasto</button>
      </form>
      {categorias.length > 0 ? (
        <p className="text-sm text-tinta-suave">
          {categorias.map((k, i) => (
            <Fragment key={k}>
              {i > 0 ? " · " : ""}
              <span className="whitespace-nowrap">
                {CATEGORIAS[k].nombre} <span className="font-mono tabular-nums text-tinta">{pesos(porCategoria[k])}</span>
              </span>
            </Fragment>
          ))}
        </p>
      ) : null}
      {gastos.length > 0 ? (
        <ul className="divide-y divide-borde border-y border-borde">
          {gastos.map((g) => (
            <li key={g.id} className="flex items-baseline gap-3 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block truncate">{g.concepto}</span>
                <span className="block text-sm text-tinta-suave tabular-nums">
                  {[CATEGORIAS[g.categoria].nombre, ...(g.medio === "efectivo" ? [] : [MEDIOS[g.medio].nombre]), nombreLocal(g.local), hora(g.hora)].join(" · ")}
                </span>
              </span>
              <span className="font-medium font-mono tabular-nums">{pesos(g.monto)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
