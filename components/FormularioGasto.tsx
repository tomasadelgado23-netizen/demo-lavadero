import { useState } from "react";
import type { ResultadoGasto } from "@/lib/acciones";
import { probar, type Pedido } from "@/lib/comandos";
import { efectoDelGasto } from "@/lib/consultas";
import { pesos } from "@/lib/formato";
import { CATEGORIAS, CATEGORIAS_EN_ORDEN, MEDIOS, nombreLocal, nombreMedio } from "@/lib/negocio";
import { tipoDeGasto } from "@/lib/consultas/caja";
import type { CategoriaId, Estado, Gasto, LocalDelGasto, LocalId, MedioId, Rol, TipoGasto } from "@/lib/tipos";
import type { Hacer } from "./tipos-app";
import { Error } from "./ErrorDeCampo";
import { Fichas } from "./Fichas";
import { Opciones } from "./Opciones";

type Errores = Extract<ResultadoGasto, { ok: false }>["errores"];
const dondeVa = (estado: Estado, local: LocalDelGasto) => (local === "ambos" ? "los dos locales (gasto conjunto)" : nombreLocal(estado, local));
const ROTULO = "mb-1 block text-sm font-medium text-tinta-suave";

/**
 * El gasto, en la hoja de Caja (S23): en qué, cuánto, con qué se pagó, de qué
 * tipo, si es del día o un costo fijo (S8) y si es de este local o de los dos (conjunto: no sale de ninguna caja,
 * S33; eso lo elige solo el dueño). Abajo, en una línea, si sale de la caja. Con `editando`, lo corrige.
 */
export function FormularioGasto(props: { estado: Estado; local: LocalId; rol: Rol; hacer: Hacer; editando: Gasto | null; alTerminar: () => void }) {
  const { estado, local: delLocal, rol, hacer, editando, alTerminar } = props;
  const [local, setLocal] = useState<LocalDelGasto>(editando?.local ?? delLocal);
  const [concepto, setConcepto] = useState(editando?.concepto ?? "");
  const [monto, setMonto] = useState(editando ? String(editando.monto) : "");
  const [medio, setMedio] = useState<MedioId>(editando?.medio ?? "efectivo");
  const [categoria, setCategoria] = useState<CategoriaId>(editando?.categoria ?? "insumos");
  const [tipo, setTipo] = useState<TipoGasto>(editando ? tipoDeGasto(editando) : "diario");
  const [errores, setErrores] = useState<Errores>({});

  const enviar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const datos = { local, concepto, monto, medio, categoria, tipo };
    const pedido: Pedido = editando ? { tipo: "editarGasto", datos: { gastoId: editando.id, datos } } : { tipo: "cargarGasto", datos };
    const r = probar(estado, pedido);
    if (!r.ok) {
      setErrores(r.errores);
      document.getElementById(r.errores.concepto ? "campo-concepto" : "campo-monto")?.focus();
      return;
    }
    const gasto = editando ? r.estado.gastos.find((g) => g.id === editando.id) : r.estado.gastos.at(-1);
    const hecho = editando ? "Gasto corregido" : "Gasto cargado";
    hacer(pedido, { texto: `${hecho} en ${dondeVa(estado, local)}: ${pesos(gasto?.monto ?? 0)}.` });
    alTerminar();
  };

  return (
    <>
      <form id="form-gasto" onSubmit={enviar} noValidate className="sin-barra grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-5 py-4 max-lg:px-4">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_9.5rem]">
          <div>
            <label htmlFor="campo-concepto" className={ROTULO}>En qué</label>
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
            <label htmlFor="campo-monto" className={ROTULO}>Cuánto</label>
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
        </div>
        <fieldset className="min-w-0">
          <legend className={ROTULO}>Pagado con</legend>
          <Fichas nombre="medio-gasto" valor={medio} alCambiar={setMedio} opciones={MEDIOS} texto={nombreMedio} />
        </fieldset>
        <fieldset className="min-w-0">
          <legend className={ROTULO}>Tipo</legend>
          <Fichas nombre="tipo-gasto" valor={categoria} alCambiar={setCategoria} opciones={CATEGORIAS_EN_ORDEN} texto={(c) => CATEGORIAS[c].nombre} />
        </fieldset>
        <div>
          <p className={ROTULO} aria-hidden>Del día o fijo</p>
          <Opciones
            nombre="tipo-gasto-fijo"
            rotulo="Si es un gasto del día o un costo fijo"
            opciones={[{ valor: "diario", texto: "Del día" }, { valor: "fijo", texto: "Costo fijo" }]}
            valor={tipo}
            alCambiar={setTipo}
          />
          <p className="mt-1 text-xs text-tinta-tenue">Del día: agua, gaseosas. Fijo: luz, adelantos de sueldo.</p>
        </div>
        {rol === "dueno" ? (
          <div>
            <p className={ROTULO} aria-hidden>De qué local</p>
            <Opciones
              nombre="local-gasto"
              rotulo="De qué local es el gasto"
              opciones={[{ valor: delLocal, texto: `Este local (${nombreLocal(estado, delLocal)})` }, { valor: "ambos", texto: "Los dos locales" }]}
              valor={local}
              alCambiar={setLocal}
            />
          </div>
        ) : null}
      </form>
      <div className="grid shrink-0 gap-2.5 border-t border-borde px-5 pt-3 pb-4 max-lg:px-4 max-lg:pb-[max(1rem,env(safe-area-inset-bottom))]">
        <p className="text-sm text-tinta-suave" aria-live="polite">
          {efectoDelGasto(estado, delLocal, { local, monto, medio }, editando?.id ?? null)}
        </p>
        <button type="submit" form="form-gasto" className="boton boton-fuerte w-full text-lg">
          {editando ? "Guardar cambios" : "Cargar gasto"}
        </button>
      </div>
    </>
  );
}
