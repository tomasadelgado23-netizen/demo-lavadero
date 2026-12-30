import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { useOcupado } from "./usarOcupado";

/** `confirmar`: antes de hacerlo, el mismo menú pregunta (lo que no se deshace). */
export type OpcionDeFila = { texto: string; hacer: () => void; confirmar?: { si: string; no: string } };

/** A qué opción lleva la tecla; `null` si no mueve. Las flechas dan la vuelta. */
export function moverEnMenu(tecla: string, desde: number, cuantas: number): number | null {
  if (tecla === "ArrowDown") return (desde + 1) % cuantas;
  if (tecla === "ArrowUp") return (desde - 1 + cuantas) % cuantas;
  if (tecla === "Home") return 0;
  return tecla === "End" ? cuantas - 1 : null;
}

/** Lo que ocupa la barra de abajo del celular: el menú no queda atrás. */
const BARRA_ABAJO = 88;
const OPCION = "flex min-h-11 w-full items-center rounded-lg px-3 text-left whitespace-nowrap hover:bg-hundido-hover focus-visible:-outline-offset-2";

/** «⋯» de una fila: un menú chico que se maneja con el teclado y se cierra con Esc o tocando afuera. */
export function MenuDeFila({ rotulo, opciones }: { rotulo: string; opciones: OpcionDeFila[] }) {
  const [abierto, setAbierto] = useState(false);
  useOcupado("menu", abierto);
  const [arriba, setArriba] = useState(false);
  const [pregunta, setPregunta] = useState<OpcionDeFila | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const items = () => [...(raiz.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];

  // Al abrir, el foco va a la primera opción; al preguntar, a la que no hace nada.
  useEffect(() => {
    if (abierto) items().at(pregunta ? -1 : 0)?.focus();
  }, [abierto, pregunta]);
  useEffect(() => {
    if (!abierto) return;
    const afuera = (e: PointerEvent) => {
      if (raiz.current?.contains(e.target as Node)) return;
      setAbierto(false);
      setPregunta(null);
    };
    document.addEventListener("pointerdown", afuera);
    return () => document.removeEventListener("pointerdown", afuera);
  }, [abierto]);

  const cerrar = () => {
    // Primero el foco: si la acción abre la hoja, al cerrarla vuelve acá.
    boton.current?.focus();
    setAbierto(false);
    setPregunta(null);
  };
  const alternar = (ev: MouseEvent<HTMLButtonElement>) => {
    if (abierto) return cerrar();
    const { bottom } = ev.currentTarget.getBoundingClientRect();
    setArriba(bottom + opciones.length * 44 + BARRA_ABAJO > window.innerHeight);
    setAbierto(true);
  };
  const elegir = (o: OpcionDeFila) => {
    if (o.confirmar) return setPregunta(o);
    cerrar();
    o.hacer();
  };
  const alTeclear = (ev: KeyboardEvent) => {
    if (!abierto) return;
    if (ev.key === "Escape") {
      ev.preventDefault();
      return cerrar();
    }
    if (ev.key === "Tab") return cerrar();
    const lista = items();
    const a = moverEnMenu(ev.key, lista.indexOf(document.activeElement as HTMLElement), lista.length);
    if (a === null) return;
    ev.preventDefault();
    lista[a]?.focus();
  };
  // «No» queda última, donde estaba la opción: un doble toque no confirma.
  const visibles: OpcionDeFila[] = pregunta?.confirmar
    ? [
        { texto: pregunta.confirmar.si, hacer: pregunta.hacer },
        { texto: pregunta.confirmar.no, hacer: () => {} },
      ]
    : opciones;

  return (
    <div ref={raiz} onKeyDown={alTeclear} className="relative">
      <button
        ref={boton}
        type="button"
        onClick={alternar}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-label={rotulo}
        className="grid size-11 place-items-center rounded-[10px] text-tinta-suave hover:bg-hundido hover:text-tinta aria-expanded:bg-hundido"
      >
        <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="5" cy="12" r="1.6" />
          <circle cx="12" cy="12" r="1.6" />
          <circle cx="19" cy="12" r="1.6" />
        </svg>
      </button>
      {abierto ? (
        <div role="menu" aria-label={rotulo} className={`absolute right-0 z-20 min-w-40 rounded-xl bg-hundido p-1 shadow-lg shadow-black/50 ${arriba ? "bottom-full mb-1" : "top-full mt-1"}`}>
          {visibles.map((o, i) => (
            <button key={o.texto} type="button" role="menuitem" tabIndex={-1} onClick={() => elegir(o)} className={`${OPCION} ${pregunta && i === 0 ? "text-error" : ""}`}>
              {o.texto}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
