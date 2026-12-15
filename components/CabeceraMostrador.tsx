import { useState } from "react";
import { diaCorto } from "@/lib/formato";
import { lugaresOcupados, textoLugares } from "@/lib/lugares";
import { nombreLocal } from "@/lib/negocio";
import type { Estado, LocalId } from "@/lib/tipos";
import { IconoCargar } from "./Iconos";

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** «Entra un auto», o «Seguir con AB 123 CD» si quedó una carga a medias. */
export function BotonEntra({ aMedias, abrir, ancho = false }: { aMedias: string; abrir?: () => void; ancho?: boolean }) {
  return (
    <button
      type={abrir ? "button" : "submit"}
      onClick={abrir}
      aria-haspopup="dialog"
      className={`boton boton-fuerte gap-2 whitespace-nowrap ${ancho ? "w-full text-lg" : "min-w-44"}`}
    >
      <IconoCargar />
      {aMedias ? `Seguir con ${aMedias}` : "Entra un auto"}
    </button>
  );
}

/**
 * Arriba del tablero: el día, cuántos lugares hay ocupados y, en la
 * computadora, la patente rápida («Patente + Enter» abre la carga con la patente
 * escrita) y «Entra un auto».
 */
export function CabeceraMostrador(props: { estado: Estado; local: LocalId; aMedias: string; abrir: (patente: string) => void; escritorio: boolean }) {
  const { estado, local, aMedias, abrir, escritorio } = props;
  const [rapida, setRapida] = useState("");
  const ocupados = textoLugares(lugaresOcupados(estado, local), estado.locales[local].lugares);

  const entrar = (e: React.FormEvent) => {
    e.preventDefault();
    abrir(rapida);
    setRapida("");
  };

  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h2 className="text-2xl leading-tight max-lg:text-[1.375rem]">Hoy en {nombreLocal(local)}</h2>
        <p className="text-sm text-tinta-suave tabular-nums">
          {mayuscula(diaCorto(estado.ahora))} · {ocupados}
        </p>
      </div>
      {escritorio ? (
        <form onSubmit={entrar} className="ml-auto flex items-center gap-2">
          <label htmlFor="patente-rapida" className="sr-only">Patente del auto que entra</label>
          <input
            id="patente-rapida"
            value={rapida}
            onChange={(e) => setRapida(e.target.value.toUpperCase())}
            placeholder="Patente + Enter"
            maxLength={12}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="campo min-h-12! w-48 font-cartel text-xl font-bold tracking-wide placeholder:font-sans placeholder:text-base placeholder:font-normal placeholder:tracking-normal"
          />
          <BotonEntra aMedias={aMedias} />
        </form>
      ) : null}
    </header>
  );
}
