import { useEffect, useId, useLayoutEffect, useRef } from "react";
import { datosQueFaltan, leerAviso, partesDelAviso } from "@/lib/aviso-editable";
import { Error } from "./ErrorDeCampo";

const DATO = "cursor-default rounded-[5px] bg-white/15 px-1.5 py-px whitespace-nowrap";

/** Un dato que se completa solo: se borra entero, no se escribe adentro. */
function crearDato(marca: string, valor: string) {
  const dato = document.createElement("span");
  dato.contentEditable = "false";
  dato.dataset.marca = marca;
  dato.className = DATO;
  dato.title = "Se completa solo con cada auto";
  dato.textContent = valor;
  return dato;
}

/**
 * El aviso se escribe sobre el globo, como le llega al cliente
 * (`design/aviso-listo/01-sobre-el-mensaje.html`). Lo resaltado son los datos de
 * cada auto; si se borra uno, abajo aparece el botón para volver a ponerlo.
 */
export function EditorAviso(props: {
  id: string;
  rotulo: string;
  valor: string;
  /** El ejemplo de cada dato, por su marca. */
  datos: Record<string, string>;
  alCambiar: (valor: string) => void;
  max: number;
  error?: string;
}) {
  const { id, rotulo, valor, datos, alCambiar, max, error } = props;
  const idRotulo = useId();
  const caja = useRef<HTMLDivElement>(null);

  // Adentro escribe el navegador, no React. Se vuelve a dibujar solo si cambió desde
  // afuera (volver al original, otro equipo, el nombre del negocio): si no, se perdería el cursor.
  const ejemplo = JSON.stringify(datos);
  const dibujado = useRef<string | null>(null);
  useLayoutEffect(() => {
    const c = caja.current;
    if (!c || (dibujado.current === ejemplo && leerAviso(c) === valor)) return;
    const valores = JSON.parse(ejemplo) as Record<string, string>;
    c.replaceChildren(...partesDelAviso(valor).map((p) => ("marca" in p ? crearDato(p.marca, valores[p.marca] ?? "") : document.createTextNode(p.texto))));
    dibujado.current = ejemplo;
  }, [valor, ejemplo]);

  // El `maxLength` de un campo, que acá no existe. Lo pegado entra entero o no entra.
  useEffect(() => {
    const c = caja.current;
    if (!c) return;
    const frenar = (ev: InputEvent) => {
      if (!ev.inputType.startsWith("insert")) return;
      const nuevo = ev.data ?? ev.dataTransfer?.getData("text/plain") ?? "\n";
      if (leerAviso(c).length + nuevo.length > max) ev.preventDefault();
    };
    c.addEventListener("beforeinput", frenar);
    return () => c.removeEventListener("beforeinput", frenar);
  }, [max]);

  /** Donde está el cursor; si no se tocó el mensaje, al final. */
  const agregar = (marca: string) => {
    const c = caja.current;
    if (!c || leerAviso(c).length + marca.length + 3 > max) return;
    const seleccion = window.getSelection();
    const dato = crearDato(marca, datos[marca] ?? "");
    c.focus();
    if (seleccion?.rangeCount && c.contains(seleccion.anchorNode) && seleccion.anchorNode !== c) {
      const rango = seleccion.getRangeAt(0);
      rango.deleteContents();
      rango.insertNode(dato);
    } else {
      if (/\S$/.test(leerAviso(c))) c.append(" ");
      c.append(dato);
    }
    seleccion?.collapse(dato.parentNode, [...(dato.parentNode?.childNodes ?? [])].indexOf(dato) + 1);
    alCambiar(leerAviso(c));
  };

  const faltan = datosQueFaltan(valor);
  const sinPatente = faltan.some((d) => d.marca === "patente") ? "Falta la patente: agregala para que el cliente sepa qué auto es." : undefined;
  const mensaje = error ?? sinPatente;
  return (
    <div>
      <p id={idRotulo} className="mb-1.5">{rotulo}</p>
      <div className="rounded-xl bg-chat p-3.5 sm:p-6">
        <div
          ref={caja}
          id={id}
          role="textbox"
          aria-multiline="true"
          aria-labelledby={idRotulo}
          aria-invalid={Boolean(mensaje)}
          aria-describedby={mensaje ? `${id}-error` : undefined}
          tabIndex={0}
          contentEditable="plaintext-only"
          suppressContentEditableWarning
          spellCheck
          onInput={(ev) => alCambiar(leerAviso(ev.currentTarget))}
          className="ml-auto min-h-36 max-w-xl cursor-text rounded-xl rounded-tr-sm bg-burbuja-propia px-4 py-3 text-lg leading-normal wrap-anywhere whitespace-pre-wrap text-chat-tinta ring-white/25 hover:ring-1"
        />
      </div>
      <Error id={`${id}-error`} texto={mensaje} />
      {faltan.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {faltan.map((d) => (
            // El `mousedown` no saca el cursor del mensaje: el dato va donde estaba.
            <button key={d.marca} type="button" onMouseDown={(ev) => ev.preventDefault()} onClick={() => agregar(d.marca)} aria-label={`Agregar ${d.nombre.toLowerCase()} al aviso`} className="boton boton-secundario min-h-11">
              + {d.nombre}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
