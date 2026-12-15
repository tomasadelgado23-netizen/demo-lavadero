import { useState } from "react";
import { cargarGasto, editarGasto, type ResultadoGasto } from "@/lib/acciones";
import { pesos } from "@/lib/formato";
import { CATEGORIAS, CATEGORIAS_EN_ORDEN, LOCALES, MEDIOS, nombreLocal, nombreMedio } from "@/lib/negocio";
import type { CategoriaId, Estado, Gasto, LocalId, MedioId } from "@/lib/tipos";
import type { Hacer } from "./Demo";
import { GastosDeHoy } from "./GastosDeHoy";
import { Opciones } from "./Opciones";
import { Renglon } from "./Renglon";

type Errores = Extract<ResultadoGasto, { ok: false }>["errores"];
const OPCIONES = LOCALES.map((l) => ({ valor: l, texto: nombreLocal(l) }));

const Error = ({ id, texto }: { id: string; texto?: string }) =>
  texto ? <p id={id} className="mt-1.5 font-medium text-error">{texto}</p> : null;

const ficha = (elegida: boolean) =>
  `flex min-h-11 cursor-pointer items-center justify-center rounded-[10px] px-3 text-center font-medium leading-tight transition-colors ring-inset has-focus-visible:outline-3 has-focus-visible:outline-tinta ${
    elegida ? "bg-hundido ring-2 ring-tinta" : "bg-superficie ring-1 ring-borde hover:bg-hundido"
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

/** Un gasto se carga en un paso. Solo el de efectivo resta de la caja de su local. Arranca en el local en el que se trabaja. */
export function FormularioGasto({ estado, local: delLocal, hacer }: { estado: Estado; local: LocalId; hacer: Hacer }) {
  const [local, setLocal] = useState<LocalId>(delLocal);
  const [concepto, setConcepto] = useState("");
  const [monto, setMonto] = useState("");
  const [medio, setMedio] = useState<MedioId>("efectivo");
  const [categoria, setCategoria] = useState<CategoriaId>("insumos");
  const [errores, setErrores] = useState<Errores>({});
  const [editando, setEditando] = useState<string | null>(null);
  // Si el gasto que se estaba editando se anuló, el formulario vuelve a cargar.
  const enEdicion = editando && estado.gastos.some((g) => g.id === editando) ? editando : null;

  const limpiar = () => {
    setConcepto("");
    setMonto("");
    setErrores({});
    setEditando(null);
  };

  const editar = (g: Gasto) => {
    setEditando(g.id);
    setLocal(g.local);
    setConcepto(g.concepto);
    setMonto(String(g.monto));
    setMedio(g.medio);
    setCategoria(g.categoria);
    setErrores({});
    document.getElementById("gastos")?.scrollIntoView({ block: "start", behavior: "smooth" });
    document.getElementById("campo-monto")?.focus({ preventScroll: true });
  };

  const enviar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const datos = { local, concepto, monto, medio, categoria };
    const r = enEdicion ? editarGasto(estado, enEdicion, datos) : cargarGasto(estado, datos);
    if (!r.ok) {
      setErrores(r.errores);
      document.getElementById(r.errores.concepto ? "campo-concepto" : "campo-monto")?.focus();
      return;
    }
    const gasto = enEdicion ? r.estado.gastos.find((g) => g.id === enEdicion) : r.estado.gastos.at(-1);
    const hecho = enEdicion ? "Gasto corregido" : "Gasto cargado";
    hacer(() => r.estado, { texto: `${hecho} en ${nombreLocal(local)}: ${pesos(gasto?.monto ?? 0)}.` });
    limpiar();
  };

  return (
    <div className="space-y-8">
      <section aria-labelledby="gastos">
        <h2 id="gastos" className="scroll-mt-4 text-xl font-medium">{enEdicion ? "Corregir gasto" : "Cargar gasto"}</h2>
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
            <Fichas nombre="medio-gasto" valor={medio} alCambiar={setMedio} opciones={MEDIOS} texto={nombreMedio} />
          </Renglon>
          <Renglon rotulo="Tipo">
            <Fichas nombre="tipo-gasto" valor={categoria} alCambiar={setCategoria} opciones={CATEGORIAS_EN_ORDEN} texto={(c) => CATEGORIAS[c].nombre} />
          </Renglon>
          <div className="flex flex-wrap gap-2 pt-5 lg:pl-[calc(9rem+1.5rem)] bajita:pt-4">
            <button type="submit" className="boton boton-fuerte w-full text-lg sm:w-auto sm:px-10">
              {enEdicion ? "Guardar cambios" : "Cargar gasto"}
            </button>
            {enEdicion ? (
              <button type="button" onClick={limpiar} className="boton boton-secundario w-full sm:w-auto">
                Cancelar
              </button>
            ) : null}
          </div>
        </form>
      </section>

      <GastosDeHoy estado={estado} local={delLocal} hacer={hacer} editando={enEdicion} alEditar={editar} />
    </div>
  );
}
