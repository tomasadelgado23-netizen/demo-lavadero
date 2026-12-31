import { useEffect, useRef, useState } from "react";
import { ALTO_FLECHA, bajarDeAPantalla, lugarDeLasFlechas, type LugarFlechas } from "@/lib/flechas";

const BOTON = "fixed z-20 grid place-items-center rounded-lg bg-hundido text-tinta hover:bg-hundido-hover disabled:bg-superficie disabled:text-borde-fuerte";
const BOTONES = [
  { hacia: -1, nombre: "Subir", trazo: "m5 15 7-7 7 7" },
  { hacia: 1, nombre: "Bajar", trazo: "m5 9 7 7 7-7" },
] as const;

export function BotonesDeBajar({ lugar, mover }: { lugar: LugarFlechas; mover: (hacia: 1 | -1) => void }) {
  return (
    <>
      {BOTONES.map(({ hacia, nombre, trazo }) => (
        <button
          key={nombre}
          type="button"
          // El teclado ya baja con sus flechas.
          tabIndex={-1}
          aria-label={nombre}
          title={nombre}
          disabled={hacia === 1 ? !lugar.baja : !lugar.sube}
          // El cursor sigue en el campo que se estaba escribiendo.
          onMouseDown={(ev) => ev.preventDefault()}
          onClick={() => mover(hacia)}
          className={BOTON}
          style={{ left: lugar.left, width: lugar.ancho, height: ALTO_FLECHA, top: hacia === 1 ? lugar.bottom - ALTO_FLECHA : lugar.top }}
        >
          <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d={trazo} />
          </svg>
        </button>
      ))}
    </>
  );
}

/**
 * ▲ y ▼ grandes en la barra de la primera `.barra-con-mouse` que hay al lado: en la
 * notebook del local no anda la rueda ni se puede arrastrar. Va junto a la zona, en
 * la pantalla o en la hoja: lo de afuera de un `dialog` abierto no se toca.
 */
export function FlechasDeBajar() {
  const marca = useRef<HTMLSpanElement>(null);
  const [lugar, setLugar] = useState<LugarFlechas | null>(null);
  const zona = () => marca.current?.parentElement?.querySelector<HTMLElement>(".barra-con-mouse") ?? null;

  useEffect(() => {
    const padre = marca.current?.parentElement;
    if (!padre) return;
    // `medir` corre recién cuando avisan: para entonces `tamano` ya está.
    const medir = () => {
      const z = padre.querySelector<HTMLElement>(".barra-con-mouse");
      // Lo de adentro puede crecer sin que cambie nada más (una letra que tarda, un texto que se agranda).
      if (z) for (const x of [z, ...z.children]) tamano.observe(x);
      const nuevo = lugarDeLasFlechas(z);
      setLugar((antes) => (JSON.stringify(antes) === JSON.stringify(nuevo) ? antes : nuevo));
    };
    // Lo que cambia el alto o cambia de zona: otra sección, otro paso de la hoja, un auto más.
    const cambios = new MutationObserver(medir);
    cambios.observe(padre, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "open", "hidden"] });
    // También mide al empezar.
    const tamano = new ResizeObserver(medir);
    tamano.observe(padre);
    // `scroll` no sube, pero sí se ve en la captura.
    padre.addEventListener("scroll", medir, true);
    window.addEventListener("resize", medir);
    return () => {
      cambios.disconnect();
      tamano.disconnect();
      padre.removeEventListener("scroll", medir, true);
      window.removeEventListener("resize", medir);
    };
  }, []);

  const mover = (hacia: 1 | -1) => {
    const z = zona();
    if (z) bajarDeAPantalla(z, hacia, matchMedia("(prefers-reduced-motion: reduce)").matches);
  };
  return (
    <>
      <span ref={marca} hidden />
      {lugar ? <BotonesDeBajar lugar={lugar} mover={mover} /> : null}
    </>
  );
}
