import { useState } from "react";
import { veTodo } from "@/lib/acceso";
import { filtrarMovimientos, movimientosDeHoy, porCobrarDe, sinCobrar, type FiltroMovimientos, type Movimiento } from "@/lib/consultas";
import { cuentasDe } from "@/lib/cuentas";
import { pesos } from "@/lib/formato";
import { precioDeLista, trabajoDe } from "@/lib/negocio";
import type { Estado, Gasto, LocalId, Rol } from "@/lib/tipos";
import type { Hacer } from "./tipos-app";
import { FilaGasto } from "./FilaGasto";
import { FilaSueldo } from "./FilaSueldo";
import { FilaCobro, FilaPendiente } from "./FilasCaja";
import { useCobro } from "./usarCobro";

const FILTROS: { id: FiltroMovimientos; texto: string; de?: Movimiento["tipo"] }[] = [
  { id: "todo", texto: "Todos" },
  { id: "cobros", texto: "Cobros", de: "cobro" },
  { id: "gastos", texto: "Gastos", de: "gasto" },
  { id: "sueldos", texto: "Sueldos", de: "sueldo" },
];
const CABEZA = "mb-1 flex min-h-11 flex-wrap items-center justify-between gap-x-4 text-[1.0625rem] font-semibold";
const LISTA = "divide-y divide-borde";

/**
 * Lo de hoy en Caja (S9): «Falta cobrar» (también de otros días, el más viejo
 * primero) y «Movimientos», los cobros, los gastos y los sueldos juntos, el último arriba.
 * Una sección vacía no se muestra; los filtros, solo los de lo que hay, si hay de más de uno.
 */
export function MovimientosDeHoy(props: { estado: Estado; local: LocalId; rol: Rol; hacer: Hacer; editar: (g: Gasto) => void }) {
  const { estado, local, rol, hacer, editar } = props;
  const [filtro, setFiltro] = useState<FiltroMovimientos>("todo");
  const cobro = useCobro(hacer, true);
  const todos = movimientosDeHoy(estado, local);
  const tipos = new Set(todos.map((m) => m.tipo));
  const filtros = tipos.size > 1 ? FILTROS.filter((f) => !f.de || tipos.has(f.de)) : [];
  // Si se fue lo último de lo elegido (se anuló), se ve todo.
  const elegido = filtros.some((f) => f.id === filtro) ? filtro : "todo";
  const movs = filtrarMovimientos(todos, elegido);
  const pendientes = sinCobrar(estado, local);

  if (todos.length === 0 && pendientes.length === 0) return <p className="text-tinta-suave">Todavía no hay movimientos hoy.</p>;
  return (
    <>
      {pendientes.length > 0 ? (
        <section aria-labelledby="falta-cobrar">
          <div className={CABEZA}>
            <h3 id="falta-cobrar">Falta cobrar</h3>
            {/* En la computadora, el total arriba de la columna de montos. */}
            <span className="tabular-nums lg:mr-30">{pesos(porCobrarDe(estado, local).total)}</span>
          </div>
          <ul className={LISTA}>
            {pendientes.map((l) => (
              <FilaPendiente key={l.id} lavado={l} ahora={estado.ahora} trabajo={trabajoDe(estado, l)} lista={precioDeLista(l)} abierta={cobro.abierta === l.id}
                alAbrir={(ev) => cobro.abrir(ev, l.id)} alCerrar={cobro.cerrar} alCobrar={(ev, m, c, importe) => cobro.cobrarUno(ev, l, m, c, importe)} cuentas={cuentasDe(estado)} />
            ))}
          </ul>
        </section>
      ) : null}
      {todos.length > 0 ? (
        <section aria-labelledby="movimientos">
          <div className={CABEZA}>
            <h3 id="movimientos">Movimientos</h3>
            {filtros.length > 0 ? (
              <div role="group" aria-label="Qué movimientos ver" className="flex flex-wrap gap-1 text-base font-normal">
                {filtros.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={elegido === f.id}
                    onClick={() => setFiltro(f.id)}
                    className="min-h-11 rounded-lg px-3 text-tinta-suave hover:text-tinta aria-pressed:bg-hundido aria-pressed:text-tinta lg:min-h-10"
                  >
                    {f.texto}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <ul className={LISTA}>
            {movs.map((m) =>
              m.tipo === "cobro" ? (
                <FilaCobro key={m.id} mov={m} trabajo={trabajoDe(estado, m.lavado)}
                  deshacer={() => hacer({ tipo: "deshacerCobro", datos: { lavadoId: m.id } }, { texto: `${m.lavado.patente}: cobro deshecho, vuelve a Falta cobrar.` })} />
              ) : m.tipo === "sueldo" ? (
                <FilaSueldo key={m.id} mov={m} editar={() => editar(m.gasto)}
                  anular={() => hacer({ tipo: "anularGasto", datos: { gastoId: m.id } }, { texto: `Sueldo anulado: ${m.gasto.sueldo.empleado}, ${pesos(m.monto)}.` })} />
              ) : (
                <FilaGasto key={m.id} mov={m} corregible={!m.conjunto || veTodo(rol)} editar={() => editar(m.gasto)}
                  anular={() => hacer({ tipo: "anularGasto", datos: { gastoId: m.id } }, { texto: `Gasto anulado: ${m.gasto.concepto}, ${pesos(m.monto)}.` })} />
              ),
            )}
          </ul>
        </section>
      ) : null}
    </>
  );
}
