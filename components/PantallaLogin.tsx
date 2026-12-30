import { useState } from "react";

/**
 * «Entrar» con mail y clave (S3): cada uno con su cuenta, dueño o encargado de
 * un local. Las cuentas las crea el sistema; acá no hay registro.
 */
export function PantallaLogin(props: { negocio: string; entrar: (email: string, clave: string) => Promise<string | null>; aviso?: string | null }) {
  const { negocio, entrar, aviso } = props;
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
    <main className="barra-con-mouse flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 py-8 sm:justify-center sm:py-10">
      <section aria-labelledby="entrar" className="flex w-full max-w-[22rem] flex-col items-center gap-7">
        <h1 id="entrar" className="titulo-pantalla text-center wrap-anywhere">{negocio}</h1>
        {aviso ? <p role="status" className="text-center text-tinta-suave">{aviso}</p> : null}
        <form onSubmit={enviar} noValidate className="grid w-full gap-3">
          <div>
            <label htmlFor="email" className="mb-1.5 block">Mail</label>
            <input id="email" name="email" type="email" autoComplete="username" autoFocus required className="campo w-full" />
          </div>
          <div>
            <label htmlFor="clave" className="mb-1.5 block">Clave</label>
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
            {error ? <p id="clave-error" className="mt-1.5 font-medium text-error">{error}</p> : null}
          </div>
          <button type="submit" disabled={entrando} className="boton boton-principal">
            {entrando ? "Entrando…" : "Entrar"}
          </button>
        </form>
      </section>
    </main>
  );
}
