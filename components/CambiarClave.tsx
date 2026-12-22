import { useState } from "react";
import type { LocalId } from "@/lib/tipos";
import { cambiarMiClave } from "@/lib/usuarios-cliente";
import { HojaCarga } from "./HojaCarga";

/** Llave (de lucide «key-round»), para «Cambiar mi clave». */
export const IconoClave = () => (
  <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
    <path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z" />
    <circle cx="16.5" cy="7.5" r=".5" fill="currentColor" />
  </svg>
);

/**
 * «Cambiar mi clave» (onboarding S1), para cualquiera: la de ahora y la nueva
 * dos veces. Las otras sesiones se cierran; este equipo sigue adentro.
 */
export function CambiarClave({ abierta, cerrar, local }: { abierta: boolean; cerrar: () => void; local: LocalId }) {
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const alCerrar = () => {
    setError(null);
    setListo(false);
    cerrar();
  };

  const enviar = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const actual = String(datos.get("actual") ?? "");
    const nueva = String(datos.get("nueva") ?? "");
    const repetida = String(datos.get("repetida") ?? "");
    // Lo que se ve sin preguntar: el servidor igual lo vuelve a revisar.
    const aviso = nueva.length < 8 ? "La clave nueva tiene que tener al menos 8 caracteres." : nueva !== repetida ? "Las claves nuevas no coinciden." : null;
    if (aviso) {
      setError(aviso);
      return;
    }
    setEnviando(true);
    const r = await cambiarMiClave({ actual, nueva, repetida });
    setEnviando(false);
    setError(r.ok ? null : r.error);
    setListo(r.ok);
  };

  return (
    <HojaCarga abierta={abierta} cerrar={alCerrar} local={local} primerCampo="#clave-actual" titulo="Cambiar mi clave" cerrarTexto="Cerrar">
      <div className="sin-barra min-h-0 flex-1 overflow-y-auto px-5 py-5 max-lg:px-4">
        {listo ? (
          <div className="grid gap-4">
            <p role="status" className="font-medium">Listo, tu clave cambió.</p>
            <p className="text-tinta-suave">Si tenías la sesión abierta en otro equipo, ahí vas a tener que entrar de nuevo con la clave nueva.</p>
            <button type="button" onClick={alCerrar} className="boton boton-principal justify-self-start">
              Cerrar
            </button>
          </div>
        ) : (
          <form onSubmit={enviar} noValidate className="grid gap-3">
            <div>
              <label htmlFor="clave-actual" className="mb-1 block text-sm text-tinta-suave">Clave actual</label>
              <input id="clave-actual" name="actual" type="password" autoComplete="current-password" required className="campo w-full" />
            </div>
            <div>
              <label htmlFor="clave-nueva" className="mb-1 block text-sm text-tinta-suave">Clave nueva (mínimo 8 caracteres)</label>
              <input id="clave-nueva" name="nueva" type="password" autoComplete="new-password" minLength={8} required className="campo w-full" />
            </div>
            <div>
              <label htmlFor="clave-repetida" className="mb-1 block text-sm text-tinta-suave">Repetí la clave nueva</label>
              <input
                id="clave-repetida"
                name="repetida"
                type="password"
                autoComplete="new-password"
                required
                aria-invalid={Boolean(error)}
                aria-describedby="cambiar-clave-error"
                className="campo w-full"
              />
            </div>
            {error ? (
              <p id="cambiar-clave-error" role="alert" className="text-sm font-medium text-error">
                {error}
              </p>
            ) : null}
            <button type="submit" disabled={enviando} className="boton boton-principal justify-self-start">
              {enviando ? "Guardando…" : "Cambiar mi clave"}
            </button>
          </form>
        )}
      </div>
    </HojaCarga>
  );
}
