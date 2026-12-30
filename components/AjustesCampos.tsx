import { useState } from "react";
import type { Errores } from "@/lib/probar-todos";
import { Error } from "./ErrorDeCampo";
import { useOcupado } from "./usarOcupado";

/** Lo que comparten los formularios de Ajustes y la ficha del cliente. */

/**
 * Lo escrito encima de lo guardado: lo que no se tocó muestra siempre lo de
 * ahora, aunque lo cambie otro equipo, y no se vuelve a mandar.
 */
export function useCampos<T extends Record<string, string>>(guardado: T) {
  const [escrito, setEscrito] = useState<Partial<T>>({});
  const [errores, setErrores] = useState<Errores>({});
  const valores: T = { ...guardado, ...escrito };
  const distinto = (c: keyof T) => valores[c].trim() !== guardado[c].trim();
  useOcupado("campos", Object.keys(valores).some(distinto));
  return {
    valores,
    errores,
    setErrores,
    /** Volver a lo guardado es no haber tocado. */
    escribir: (campo: keyof T) => (valor: string) => setEscrito((x) => sinCampo(x, campo, valor === guardado[campo] ? {} : ({ [campo]: valor } as Partial<T>))),
    /** Ya se guardó por su cuenta: ese campo vuelve a mostrar lo de ahora. */
    olvidar: (campo: keyof T) => setEscrito((x) => sinCampo(x, campo, {})),
    vaciar: () => {
      setEscrito({});
      setErrores({});
    },
    cambio: (...campos: (keyof T)[]) => campos.some(distinto),
    /** Solo lo que cambió: es lo que se manda, así no se pisa lo que guardó otro equipo (QA total, S21). */
    cambios: (): Partial<T> => Object.fromEntries(Object.entries(valores).filter(([c]) => distinto(c))) as Partial<T>,
  };
}

function sinCampo<T extends object>(escrito: Partial<T>, campo: keyof T, nuevo: Partial<T>): Partial<T> {
  const resto = { ...escrito };
  delete resto[campo];
  return { ...resto, ...nuevo };
}

/** Un campo con su rótulo y su error. `largo`: se ve entero y crece (QA 23/12, S8); Enter guarda, como en los demás. */
export function Campo(props: {
  id: string;
  rotulo: string;
  valor: string;
  alCambiar: (valor: string) => void;
  error?: string;
  max: number;
  numerico?: boolean;
  telefono?: boolean;
  largo?: boolean;
  enfocar?: boolean;
  placeholder?: string;
  titulo?: string;
}) {
  const { id, rotulo, valor, alCambiar, error, max, numerico, telefono, largo, enfocar, placeholder, titulo } = props;
  const comunes = {
    id,
    name: id,
    value: valor,
    maxLength: max,
    placeholder,
    autoComplete: "off",
    autoFocus: enfocar,
    "aria-invalid": Boolean(error),
    "aria-describedby": error ? `${id}-error` : undefined,
  };
  return (
    <div className="min-w-0" title={titulo}>
      <label htmlFor={id} className="mb-1.5 block">
        {rotulo}
      </label>
      {largo ? (
        <textarea
          {...comunes}
          onChange={(e) => alCambiar(e.target.value.replace(/\n/g, " "))}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }}
          rows={1}
          className="campo block h-auto resize-none py-2.5 leading-snug [field-sizing:content]"
        />
      ) : (
        <input
          {...comunes}
          type={telefono ? "tel" : "text"}
          onChange={(e) => alCambiar(e.target.value)}
          inputMode={telefono ? "tel" : numerico ? "numeric" : undefined}
          className="campo tabular-nums"
        />
      )}
      <Error id={`${id}-error`} texto={error} />
    </div>
  );
}

/** La flecha de una fila que se toca; `atras`, la de volver. */
export const Flecha = ({ atras = false }: { atras?: boolean }) => (
  <svg
    aria-hidden
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="shrink-0 text-tinta-tenue"
  >
    <path d={atras ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} />
  </svg>
);
