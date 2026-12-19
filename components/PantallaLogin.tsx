import { useState } from "react";

/**
 * «Entrar» con mail y clave (S3): cada uno con su cuenta, dueño o encargado de
 * un local. Las cuentas las crea el sistema; acá no hay registro. `probarDemo`
 * solo llega en desarrollo, hasta que se vaya la demo (T5).
 */
export function PantallaLogin(props: { negocio: string; entrar: (email: string, clave: string) => Promise<string | null>; probarDemo?: () => void }) {
  const { negocio, entrar, probarDemo } = props;
  const [error, setError] = useState<string | null>(null);
  const [entrando, setEntrando] = useState(false);

  const enviar = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    setEntrando(true);
    const motivo = await entrar(String(datos.get("email") ?? "").trim(), String(datos.get("clave") ?? ""));
    setEntrando(false);
    setError(motivo);
    if (motivo) document.getElementById("clave")?.focus();
  };

  return (
    <main className="sin-barra flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 py-8 sm:justify-center sm:py-10">
      <section aria-labelledby="entrar" className="flex w-full max-w-[22rem] flex-col items-center gap-7">
        <p className="flex items-center gap-2.5 font-titulo text-[1.0625rem] font-semibold">
          <span aria-hidden className="flex size-5.5 items-center justify-center rounded-md bg-tinta">
            <span className="h-1 w-2.5 rounded-full bg-ambar" />
          </span>
          {negocio}
        </p>
        <h1 id="entrar" className="text-center text-[1.75rem] leading-tight sm:text-[2rem]">
          Entrar
        </h1>
        <form onSubmit={enviar} noValidate className="grid w-full gap-3">
          <div>
            <label htmlFor="email" className="mb-1 block text-sm text-tinta-suave">Mail</label>
            <input id="email" name="email" type="email" autoComplete="username" autoFocus required className="campo w-full" />
          </div>
          <div>
            <label htmlFor="clave" className="mb-1 block text-sm text-tinta-suave">Clave</label>
            <input
              id="clave"
              name="clave"
              type="password"
              autoComplete="current-password"
              required
              aria-invalid={Boolean(error)}
              aria-describedby="clave-error"
              className="campo w-full"
            />
            {error ? <p id="clave-error" className="mt-1 text-sm font-medium text-error">{error}</p> : null}
          </div>
          <button type="submit" disabled={entrando} className="boton boton-principal">
            {entrando ? "Entrando…" : "Entrar"}
          </button>
        </form>
        {probarDemo ? (
          <p className="text-center text-sm text-tinta-tenue">
            Solo en desarrollo:{" "}
            <button type="button" onClick={probarDemo} className="underline decoration-borde-fuerte underline-offset-4 hover:text-tinta">
              usar la demo sin cuenta
            </button>
          </p>
        ) : null}
      </section>
    </main>
  );
}
