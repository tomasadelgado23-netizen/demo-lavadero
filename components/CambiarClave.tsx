import { useState } from "react";
import { cambiarMiClave } from "@/lib/usuarios-cliente";
import { HojaCarga } from "./HojaCarga";
import { useOcupado } from "./usarOcupado";

/**
 * «Cambiar mi clave» (onboarding S1), para cualquiera: la de ahora y la nueva
 * dos veces. Las otras sesiones se cierran; este equipo sigue adentro.
 */
export function CambiarClave({ abierta, cerrar }: { abierta: boolean; cerrar: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  useOcupado("clave", enviando);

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
    <HojaCarga abierta={abierta} cerrar={alCerrar} primerCampo="#clave-actual" titulo="Cambiar mi clave" cerrarTexto="Cerrar">
      <div className="barra-con-mouse min-h-0 flex-1 overflow-y-auto px-7 pt-2 pb-5 max-lg:px-4">
        {listo ? (
          <div className="grid gap-4">
            <p role="status" className="font-medium">Listo, tu clave cambió.</p>
            <p className="text-tinta-suave">Si tenías la sesión abierta en otro equipo, ahí vas a tener que entrar de nuevo con la clave nueva.</p>
            <button type="button" onClick={alCerrar} className="boton boton-principal justify-self-start">
              Cerrar
            </button>
          </div>
        ) : (
          <form onSubmit={enviar} noValidate className="grid gap-3.5">
            <div>
              <label htmlFor="clave-actual" className="mb-1.5 block">Clave actual</label>
              <input id="clave-actual" name="actual" type="password" autoComplete="current-password" required className="campo w-full" />
            </div>
            <div>
              <label htmlFor="clave-nueva" className="mb-1.5 block">Clave nueva (mínimo 8 caracteres)</label>
              <input id="clave-nueva" name="nueva" type="password" autoComplete="new-password" minLength={8} required className="campo w-full" />
            </div>
            <div>
              <label htmlFor="clave-repetida" className="mb-1.5 block">Repetí la clave nueva</label>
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
              <p id="cambiar-clave-error" role="alert" className="font-medium text-error">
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
