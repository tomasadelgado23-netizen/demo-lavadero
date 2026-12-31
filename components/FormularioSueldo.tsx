import { useState } from "react";
import type { ResultadoSueldo } from "@/lib/acciones";
import { MAX_SUELDO } from "@/lib/acciones/sueldos";
import { probar, type Pedido } from "@/lib/comandos";
import { efectoDelGasto, empleadosDe, nombreDeEmpleado, pagosDeLaSemana, quePago } from "@/lib/consultas";
import { diaSemana, pesos } from "@/lib/formato";
import { PAGOS_EN_ORDEN, PAGOS_SUELDO, nombreMedio } from "@/lib/negocio";
import type { Estado, LocalId, PagoSueldo, Sueldo } from "@/lib/tipos";
import type { Hacer } from "./tipos-app";
import { Error } from "./ErrorDeCampo";
import { Fichas } from "./Fichas";

type Errores = Extract<ResultadoSueldo, { ok: false }>["errores"];
const ROTULO = "mb-1.5 block";
const FILA = "flex justify-between gap-3";
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * Pagar un sueldo, en la hoja de Caja (sueldos, S1). Al escribir un empleado que ya
 * cobró en la semana, muestra cuánto (S3): el monto lo decide quien paga. Con `editando`, lo corrige.
 */
export function FormularioSueldo(props: { estado: Estado; local: LocalId; hacer: Hacer; editando: Sueldo | null; alTerminar: () => void }) {
  const { estado, local, hacer, editando, alTerminar } = props;
  const [empleado, setEmpleado] = useState(editando?.sueldo.empleado ?? "");
  const [pago, setPago] = useState<PagoSueldo>(editando?.sueldo.pago ?? "semana");
  const [monto, setMonto] = useState(editando ? String(editando.monto) : "");
  const [detalle, setDetalle] = useState(editando?.sueldo.detalle ?? "");
  const [medio, setMedio] = useState<Sueldo["medio"]>(editando?.medio ?? "efectivo");
  const [errores, setErrores] = useState<Errores>({});
  const semana = pagosDeLaSemana(estado, local, empleado, editando?.id);

  const enviar = (evento: React.FormEvent) => {
    evento.preventDefault();
    // El comando no haría nada y parecería guardado.
    if (editando && !estado.gastos.some((g) => g.id === editando.id)) return setErrores({ empleado: "Este sueldo se anuló en otro equipo." });
    // Al corregir vale lo escrito: puede ser justo el nombre lo que se corrige.
    const nombre = editando ? empleado.trim() : nombreDeEmpleado(estado, local, empleado);
    const datos = { empleado: nombre, pago, monto, detalle, medio };
    const pedido: Pedido = editando ? { tipo: "editarSueldo", datos: { sueldoId: editando.id, datos } } : { tipo: "pagarSueldo", datos: { local, ...datos } };
    const r = probar(estado, pedido);
    if (!r.ok) {
      const e: Errores = "lavado" in r.errores ? { empleado: r.errores.lavado } : r.errores;
      setErrores(e);
      document.getElementById(e.empleado ? "campo-empleado" : "campo-monto-sueldo")?.focus();
      return;
    }
    const pagado = pesos((editando ? r.estado.gastos.find((g) => g.id === editando.id) : r.estado.gastos.at(-1))?.monto ?? 0);
    const texto = editando ? `Sueldo corregido: ${nombre}, ${pagado}.` : `Sueldo de ${nombre}: ${pagado}${medio === "efectivo" ? " salieron de la caja" : " por transferencia"}.`;
    hacer(pedido, { texto });
    alTerminar();
  };

  return (
    <>
      <form id="form-sueldo" onSubmit={enviar} noValidate className="barra-con-mouse grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-7 py-4 max-lg:px-4">
        <div>
          <label htmlFor="campo-empleado" className={ROTULO}>Empleado</label>
          <input
            id="campo-empleado"
            list="empleados-del-local"
            value={empleado}
            onChange={(e) => setEmpleado(e.target.value)}
            maxLength={MAX_SUELDO}
            autoComplete="off"
            aria-invalid={Boolean(errores.empleado)}
            aria-describedby="error-empleado"
            className="campo"
          />
          <datalist id="empleados-del-local">
            {empleadosDe(estado, local).map((n) => <option key={n} value={n} />)}
          </datalist>
          <Error id="error-empleado" texto={errores.empleado} />
        </div>
        <div aria-live="polite" className="empty:hidden">
          {semana.pagos.length > 0 ? (
            <div className="rounded-xl bg-fondo px-3.5 py-3 tabular-nums">
              <p className={FILA}>
                Ya cobró esta semana <strong className="font-semibold">{pesos(semana.total)}</strong>
              </p>
              <ul className="mt-1.5 text-tinta-suave">
                {semana.pagos.map((g) => (
                  <li key={g.id} className={FILA}>
                    <span className="min-w-0 wrap-anywhere">{`${mayuscula(diaSemana(g.hora))}, ${quePago(g)}`}</span> <span>{pesos(g.monto)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
        <fieldset className="min-w-0">
          <legend className={ROTULO}>Qué le pagás</legend>
          <Fichas nombre="pago-sueldo" valor={pago} alCambiar={setPago} opciones={PAGOS_EN_ORDEN} texto={(p) => PAGOS_SUELDO[p]} />
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="campo-monto-sueldo" className={ROTULO}>Cuánto</label>
            <input
              id="campo-monto-sueldo"
              inputMode="numeric"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              maxLength={12}
              autoComplete="off"
              aria-invalid={Boolean(errores.monto)}
              aria-describedby="error-monto-sueldo"
              className="campo tabular-nums"
            />
            <Error id="error-monto-sueldo" texto={errores.monto} />
          </div>
          <div>
            <label htmlFor="campo-detalle" className={ROTULO}>Detalle (opcional)</label>
            <input id="campo-detalle" value={detalle} onChange={(e) => setDetalle(e.target.value)} maxLength={MAX_SUELDO} autoComplete="off" className="campo" />
          </div>
        </div>
        <fieldset className="min-w-0" title={efectoDelGasto(estado, local, { local, monto, medio }, editando?.id ?? null)}>
          <legend className={ROTULO}>Pagado con</legend>
          <Fichas nombre="medio-sueldo" valor={medio} alCambiar={setMedio} opciones={["efectivo", "transferencia"] as const} texto={nombreMedio} />
        </fieldset>
      </form>
      <div className="shrink-0 px-7 pt-3 pb-4 max-lg:px-4 max-lg:pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button type="submit" form="form-sueldo" className="boton boton-fuerte w-full text-lg">
          {editando ? "Guardar cambios" : "Pagar sueldo"}
        </button>
      </div>
    </>
  );
}
