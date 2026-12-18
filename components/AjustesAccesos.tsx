import { useState } from "react";
import { clavesDe, nombreRol, ROLES } from "@/lib/acceso";
import { pedir, probar } from "@/lib/comandos";
import type { Claves, Estado, Rol } from "@/lib/tipos";
import type { Hacer } from "./Demo";

/**
 * Las claves para entrar (S10): la del dueño y la del encargado de cada local.
 * Protección de demo, no seguridad: los datos viven en el navegador.
 */
export function AjustesAccesos({ estado, hacer }: { estado: Estado; hacer: Hacer }) {
  const [claves, setClaves] = useState<Claves>(clavesDe(estado));
  const [errores, setErrores] = useState<Partial<Record<Rol, string>>>({});

  const guardar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const pedido = pedir("editarClaves", { claves });
    const r = probar(estado, pedido);
    if (!r.ok) {
      setErrores(r.errores);
      const primero = ROLES.find((rol) => r.errores[rol]);
      document.getElementById(`clave-${primero}`)?.focus();
      return;
    }
    setErrores({});
    hacer(pedido, { texto: "Claves guardadas." });
  };

  return (
    <section aria-labelledby="ajustes-accesos">
      <h2 id="ajustes-accesos" className="text-xl font-medium">Accesos</h2>
      <p className="mt-1 text-tinta-suave">
        Con su clave, el encargado entra solo a su local y no ve Finanzas ni Ajustes. Cada clave va con 4 a 6 números y las tres
        tienen que ser distintas. Es una protección de la demo: para usarla de verdad hace falta un servidor con usuarios.
      </p>
      <form onSubmit={guardar} noValidate className="mt-5 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde">
        {ROLES.map((r) => (
          <div key={r} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
            <label htmlFor={`clave-${r}`} className="font-medium">{nombreRol(r)}</label>
            <input
              id={`clave-${r}`}
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              value={claves[r]}
              onChange={(e) => setClaves({ ...claves, [r]: e.target.value })}
              aria-invalid={Boolean(errores[r])}
              aria-describedby={`clave-${r}-error`}
              className="campo w-32 font-mono tabular-nums"
            />
            {errores[r] ? <p id={`clave-${r}-error`} className="basis-full text-right text-sm font-medium text-error">{errores[r]}</p> : null}
          </div>
        ))}
        <div className="py-4">
          <button type="submit" className="boton boton-secundario">Guardar claves</button>
        </div>
      </form>
    </section>
  );
}
