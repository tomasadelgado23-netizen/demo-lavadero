import { Fragment, useState } from "react";
import { cargarGasto, type ResultadoGasto } from "@/lib/acciones";
import { cierreDelDia, gastosDeHoy } from "@/lib/consultas";
import { hora, pesos } from "@/lib/formato";
import { CATEGORIAS, CATEGORIAS_EN_ORDEN, LOCALES, MEDIOS, MEDIOS_EN_ORDEN, nombreLocal } from "@/lib/negocio";
import type { CategoriaId, Estado, LocalId, MedioId } from "@/lib/tipos";
import type { Hacer } from "./Demo";
import { Opciones } from "./Opciones";
import { Renglon } from "./Renglon";

type Errores = Extract<ResultadoGasto, { ok: false }>["errores"];
const OPCIONES = LOCALES.map((l) => ({ valor: l, texto: nombreLocal(l) }));

const Error = ({ id, texto }: { id: string; texto?: string }) =>
  texto ? <p id={id} className="mt-1.5 font-medium text-error">{texto}</p> : null;

const ficha = (elegida: boolean) =>
  `flex min-h-11 cursor-pointer items-center justify-center rounded-[10px] px-3 text-center font-medium leading-tight transition-colors ring-inset has-focus-visible:outline-3 has-focus-visible:outline-ambar ${
    elegida ? "bg-hundido ring-2 ring-ambar" : "bg-superficie ring-1 ring-borde hover:bg-hundido"
  }`;

/** Una entre cuatro, a la vista: un toque en vez de abrir un desplegable. */
function Fichas<T extends string>(props: { nombre: string; valor: T; alCambiar: (v: T) => void; opciones: readonly T[]; texto: (v: T) => string }) {
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
      {props.opciones.map((o) => (
        <label key={o} className={ficha(props.valor === o)}>
          <input type="radio" name={props.nombre} checked={props.valor === o} onChange={() => props.alCambiar(o)} className="sr-only" />
          {props.texto(o)}
        </label>
      ))}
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
    <div className="space-y-8">
      <section aria-labelledby="gastos">
        <h2 id="gastos" className="text-xl font-medium">Cargar gasto</h2>
        <p className="mt-1 mb-5 text-tinta-suave">Solo el que se paga en efectivo sale de la caja del local.</p>
        <form onSubmit={enviar} noValidate className="border-t-2 border-tinta">
          <Renglon rotulo="Local">
            <Opciones nombre="local-gasto" rotulo="Local del gasto" opciones={OPCIONES} valor={local} alCambiar={setLocal} />
          </Renglon>
          <Renglon rotulo="En qué" para="campo-concepto">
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
          </Renglon>
          <Renglon rotulo="Cuánto" para="campo-monto">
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
              className="campo font-mono tabular-nums md:max-w-xs"
            />
            <Error id="error-monto" texto={errores.monto} />
          </Renglon>
          <Renglon rotulo="Pagado con">
            <Fichas nombre="medio-gasto" valor={medio} alCambiar={setMedio} opciones={MEDIOS_EN_ORDEN} texto={(m) => MEDIOS[m].nombre} />
          </Renglon>
          <Renglon rotulo="Tipo">
            <Fichas nombre="tipo-gasto" valor={categoria} alCambiar={setCategoria} opciones={CATEGORIAS_EN_ORDEN} texto={(c) => CATEGORIAS[c].nombre} />
          </Renglon>
          <div className="pt-5 lg:pl-[calc(9rem+1.5rem)] bajita:pt-4">
            <button type="submit" className="boton boton-claro w-full text-lg sm:w-auto sm:px-10">Cargar gasto</button>
          </div>
        </form>
      </section>

      <section aria-labelledby="gastos-hoy">
        <h2 id="gastos-hoy" className="text-xl font-medium">
          Gastos de hoy <span className="text-tinta-suave">({gastos.length})</span>
        </h2>
        {categorias.length > 0 ? (
          <p className="mt-1 text-tinta-suave">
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
        {gastos.length === 0 ? (
          <p className="mt-3 text-tinta-suave">Todavía no hay gastos hoy.</p>
        ) : (
          <ul className="mt-3 divide-y divide-borde border-y border-borde">
            {gastos.map((g) => (
              <li key={g.id} className="flex items-baseline gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{g.concepto}</span>
                  <span className="block text-sm text-tinta-suave tabular-nums">
                    {[CATEGORIAS[g.categoria].nombre, MEDIOS[g.medio].nombre, nombreLocal(g.local), hora(g.hora)].join(" · ")}
                  </span>
                </span>
                <span className="font-medium font-mono tabular-nums">{pesos(g.monto)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
