import { Fragment, useState } from "react";
import { entrar, nombreRol, pistaDeClaves, ROLES } from "@/lib/acceso";
import type { Estado, Rol } from "@/lib/tipos";

/**
 * Al abrir la app (S10): la clave dice si entra el dueño o el encargado de un
 * local. Es protección de demo, no seguridad: las claves de la demo se
 * muestran abajo para que no se trabe, hasta que el dueño las cambia.
 */
export function PantallaEntrar({ estado, alEntrar }: { estado: Estado; alEntrar: (rol: Rol) => void }) {
  const [clave, setClave] = useState("");
  const [error, setError] = useState<string | null>(null);
  const claves = pistaDeClaves(estado);

  const enviar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const r = entrar(estado, clave);
    if (!r.ok) {
      setError(r.error);
      document.getElementById("clave")?.focus();
      return;
    }
    alEntrar(r.rol);
  };

  return (
    <main className="sin-barra flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 py-8 sm:justify-center sm:py-10">
      <section aria-labelledby="entrar" className="flex w-full max-w-[22rem] flex-col items-center gap-7">
        <p className="flex items-center gap-2.5 font-titulo text-[1.0625rem] font-semibold">
          <span aria-hidden className="flex size-5.5 items-center justify-center rounded-md bg-tinta">
            <span className="h-1 w-2.5 rounded-full bg-ambar" />
          </span>
          {estado.negocio}
        </p>
        <h1 id="entrar" className="text-center text-[1.75rem] leading-tight sm:text-[2rem]">
          Entrar
        </h1>
        <form onSubmit={enviar} noValidate className="grid w-full gap-3">
          <div>
            <label htmlFor="clave" className="mb-1 block text-sm text-tinta-suave">Clave</label>
            <input
              id="clave"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              autoFocus
              maxLength={6}
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              aria-invalid={Boolean(error)}
              aria-describedby="clave-error"
              className="campo w-full font-mono tabular-nums"
            />
            {error ? <p id="clave-error" className="mt-1 text-sm font-medium text-error">{error}</p> : null}
          </div>
          <button type="submit" className="boton boton-principal">Entrar</button>
        </form>
        {claves ? (
        <p className="text-center text-sm text-tinta-tenue">
          Claves de la demo:{" "}
          {/* El separador va afuera del renglón sin cortes: así en el celular baja de a un rol. */}
          {ROLES.map((r, i) => (
            <Fragment key={r}>
              {i > 0 ? " · " : null}
              <span className="whitespace-nowrap">
                {nombreRol(r)} <span className="font-mono tabular-nums">{claves[r]}</span>
              </span>
            </Fragment>
          ))}
        </p>
        ) : null}
      </section>
    </main>
  );
}
