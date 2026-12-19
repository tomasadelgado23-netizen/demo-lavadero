import { useState } from "react";
import { MAX_CUENTA } from "@/lib/acciones/cuentas";
import { pedir, probar } from "@/lib/comandos";
import { cuentasDe } from "@/lib/cuentas";
import type { Estado } from "@/lib/tipos";
import type { Hacer } from "./tipos-app";

/**
 * Las cuentas donde entran las transferencias (S7), las mismas para los dos
 * locales. Al cobrar por transferencia se elige una, y Caja y Finanzas muestran
 * cuánto entró en cada una.
 */
export function AjustesCuentas({ estado, hacer }: { estado: Estado; hacer: Hacer }) {
  const cuentas = cuentasDe(estado);
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState<string | null>(null);

  const agregar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const pedido = pedir("agregarCuenta", { nombre });
    const r = probar(estado, pedido);
    if (!r.ok) {
      setError(r.errores.cuenta ?? "Revisá el nombre.");
      document.getElementById("cuenta-nueva")?.focus();
      return;
    }
    hacer(pedido, { texto: `Cuenta agregada: ${nombre.trim()}.` });
    setNombre("");
    setError(null);
  };
  const quitar = (cuenta: string) =>
    hacer(
      { tipo: "quitarCuenta", datos: { nombre: cuenta } },
      { texto: `Cuenta quitada: ${cuenta}.`, deshacer: { tipo: "restaurarCuentas", datos: { cuentas } } },
    );

  return (
    <section aria-labelledby="ajustes-cuentas">
      <h2 id="ajustes-cuentas" className="text-xl font-medium">Cuentas para transferencias</h2>
      <p className="mt-1 text-tinta-suave">
        Al cobrar por transferencia se elige a qué cuenta entró. Caja y Finanzas muestran cuánto entró en cada una, para controlar que coincida con el banco.
        Son las mismas en los dos locales.
      </p>
      <ul className="mt-5 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde">
        {cuentas.length === 0 ? (
          <li className="py-3 text-tinta-suave">
            Todavía no hay cuentas. Mientras tanto, la transferencia se cobra sin elegir cuenta y en Caja queda como «Sin cuenta».
          </li>
        ) : null}
        {cuentas.map((c) => (
          <li key={c} className="flex items-center justify-between gap-3 py-2.5">
            <span className="font-medium">{c}</span>
            <button type="button" onClick={() => quitar(c)} className="boton text-tinta-suave hover:text-tinta" aria-label={`Quitar ${c}`}>
              Quitar
            </button>
          </li>
        ))}
        <li className="py-4">
          <form onSubmit={agregar} noValidate className="flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-1 basis-60">
              <label htmlFor="cuenta-nueva" className="mb-1 block text-sm text-tinta-suave">Cuenta nueva</label>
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
            <button type="submit" className="boton boton-secundario">Agregar</button>
            {error ? <p id="cuenta-nueva-error" className="basis-full text-sm font-medium text-error">{error}</p> : null}
          </form>
        </li>
      </ul>
    </section>
  );
}
