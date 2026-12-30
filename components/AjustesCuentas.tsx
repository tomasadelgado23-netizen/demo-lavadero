import { useState } from "react";
import { MAX_CUENTA } from "@/lib/acciones/cuentas";
import { pedir, probar } from "@/lib/comandos";
import { cuentasDe } from "@/lib/cuentas";
import { toques } from "@/lib/toques";
import type { Estado } from "@/lib/tipos";
import type { Hacer } from "./tipos-app";
import { useOcupado } from "./usarOcupado";

/**
 * Las cuentas donde entran las transferencias (S7), las mismas para los dos
 * locales: se agregan, se les cambia el nombre y se quitan. Al cobrar por
 * transferencia se elige una, y Caja y Finanzas muestran cuánto entró en cada una.
 */
export function AjustesCuentas({ estado, hacer, limpiarNovedad }: { estado: Estado; hacer: Hacer; limpiarNovedad: () => void }) {
  const cuentas = cuentasDe(estado);
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState<string | null>(null);
  /** La cuenta que se está editando, con lo que se va escribiendo. */
  const [edicion, setEdicion] = useState<{ cuenta: string; nombre: string; error: string | null } | null>(null);
  useOcupado("cuenta", nombre.trim() !== "" || edicion !== null);

  const agregar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const pedido = pedir("agregarCuenta", { nombre });
    const r = probar(estado, pedido);
    if (!r.ok) {
      limpiarNovedad();
      setError(r.errores.cuenta ?? "Revisá el nombre.");
      document.getElementById("cuenta-nueva")?.focus();
      return;
    }
    hacer(pedido, { texto: `Cuenta agregada: ${nombre.trim()}.` });
    setNombre("");
    setError(null);
  };
  const guardar = (evento: React.FormEvent) => {
    evento.preventDefault();
    if (!edicion) return;
    const pedido = pedir("editarCuenta", { anterior: edicion.cuenta, nueva: edicion.nombre });
    const r = probar(estado, pedido);
    if (!r.ok) {
      limpiarNovedad();
      setEdicion({ ...edicion, error: r.errores.cuenta ?? "Revisá el nombre." });
      document.getElementById("cuenta-editada")?.focus();
      return;
    }
    const nueva = edicion.nombre.trim();
    hacer(pedido, {
      texto: `Cuenta cambiada: ${edicion.cuenta} ahora es ${nueva}.`,
      deshacer: { tipo: "editarCuenta", datos: { anterior: nueva, nueva: edicion.cuenta } },
    });
    setEdicion(null);
  };
  const quitar = (ev: { timeStamp: number }, cuenta: string) => {
    // La de abajo sube a este lugar: el segundo toque quitaba otra.
    if (!toques.accion(ev.timeStamp)) return;
    hacer(
      { tipo: "quitarCuenta", datos: { nombre: cuenta } },
      { texto: `Cuenta quitada: ${cuenta}.`, deshacer: { tipo: "restaurarCuentas", datos: { cuentas } } },
    );
  };

  return (
    <section aria-label="Cuentas" className="max-w-3xl">
      <ul className="divide-y divide-borde" title="Se elige una al cobrar por transferencia. Son las mismas en los dos locales">
        {cuentas.length === 0 ? (
          <li className="py-3 text-tinta-suave">
            Todavía no hay cuentas para las transferencias.
          </li>
        ) : null}
        {cuentas.map((c) =>
          edicion?.cuenta === c ? (
            <li key={c} className="py-3">
              <form onSubmit={guardar} noValidate className="flex flex-wrap items-end gap-2">
                <div className="min-w-0 flex-1 basis-60">
                  <label htmlFor="cuenta-editada" className="mb-1.5 block" title="Lo ya cobrado en ella pasa al nombre nuevo">Nuevo nombre de {c}</label>
                  <input
                    id="cuenta-editada"
                    value={edicion.nombre}
                    onChange={(e) => setEdicion({ ...edicion, nombre: e.target.value })}
                    maxLength={MAX_CUENTA}
                    autoComplete="off"
                    autoFocus
                    aria-invalid={Boolean(edicion.error)}
                    aria-describedby="cuenta-editada-error"
                    className="campo"
                  />
                </div>
                <button type="submit" className="boton boton-secundario">Guardar cambios</button>
                <button type="button" onClick={() => setEdicion(null)} className="boton text-tinta-suave hover:text-tinta">
                  Cancelar
                </button>
                {edicion.error ? <p id="cuenta-editada-error" className="basis-full font-medium text-error">{edicion.error}</p> : null}
              </form>
            </li>
          ) : (
            <li key={c} className="flex flex-wrap items-center justify-between gap-x-3 py-1.5">
              <span className="min-w-0 font-medium wrap-anywhere">{c}</span>
              <span className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setEdicion({ cuenta: c, nombre: c, error: null })}
                  className="boton text-tinta-suave hover:text-tinta"
                  aria-label={`Editar ${c}`}
                >
                  Editar
                </button>
                <button type="button" onClick={(ev) => quitar(ev, c)} className="boton text-tinta-suave hover:text-tinta" aria-label={`Quitar ${c}`}>
                  Quitar
                </button>
              </span>
            </li>
          ),
        )}
      </ul>
      <form onSubmit={agregar} noValidate className="mt-5 flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-60">
          <label htmlFor="cuenta-nueva" className="mb-1.5 block">Cuenta nueva</label>
          <input
            id="cuenta-nueva"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            maxLength={MAX_CUENTA}
            placeholder="Ej.: Galicia"
            autoComplete="off"
            aria-invalid={Boolean(error)}
            aria-describedby="cuenta-nueva-error"
            className="campo"
          />
        </div>
        <button type="submit" className="boton boton-fuerte">Agregar cuenta</button>
        {error ? <p id="cuenta-nueva-error" className="basis-full font-medium text-error">{error}</p> : null}
      </form>
    </section>
  );
}
