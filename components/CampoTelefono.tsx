import type { Cliente } from "@/lib/tipos";
import { Error } from "./ErrorDeCampo";
import { Renglon } from "./Renglon";

/** El WhatsApp del cliente. Si ese teléfono ya vino, ofrece sus autos. */
export function CampoTelefono(props: {
  telefono: string;
  setTelefono: (valor: string) => void;
  error?: string;
  porTelefono: Cliente[];
  escribirPatente: (valor: string) => void;
  /** El número es de otro cliente que el del auto: ofrece pasárselo (QA total, S24). */
  pasar: { a: string; hacer: (ev: { timeStamp: number }) => void } | null;
}) {
  const { telefono, setTelefono, error, porTelefono, escribirPatente, pasar } = props;
  return (
    <Renglon rotulo="WhatsApp" para="campo-telefono">
      <input
        id="campo-telefono"
        type="tel"
        inputMode="tel"
        autoComplete="off"
        value={telefono}
        onChange={(e) => setTelefono(e.target.value)}
        maxLength={24}
        aria-invalid={Boolean(error)}
        aria-describedby="ayuda-telefono error-telefono"
        className="campo tabular-nums"
      />
      <div id="ayuda-telefono" aria-live="polite">
        {porTelefono.map((c) => (
          <div key={c.id} className="mt-1.5 text-tinta-suave">
            <p className="flex flex-wrap items-center gap-x-3">
              Ya vino{c.nombre ? `: ${c.nombre}` : ""}.
              {c.autos.map((p) => (
                <button key={p} type="button" onClick={() => escribirPatente(p)} className="font-medium text-tinta underline decoration-tinta-tenue underline-offset-2">
                  Usar {p}
                </button>
              ))}
            </p>
          </div>
        ))}
      </div>
      <Error id="error-telefono" texto={error} />
      {pasar ? (
        <button type="button" onClick={pasar.hacer} className="boton boton-secundario mt-2 min-h-11 px-3 whitespace-normal">
          Pasar el auto a {pasar.a}
        </button>
      ) : null}
    </Renglon>
  );
}
