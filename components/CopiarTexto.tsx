import { useEffect, useRef, useState } from "react";
import { IconoCopiar, IconoHecho } from "./Iconos";

/** Si el navegador no deja usar el portapapeles (sin https, permisos), el camino viejo. */
function copiarALaVieja(texto: string): boolean {
  const area = document.createElement("textarea");
  area.value = texto;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.remove();
  }
}

async function copiar(texto: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(texto);
      return true;
    }
  } catch {
    // Sin permiso: se prueba a la vieja.
  }
  return copiarALaVieja(texto);
}

type Resultado = "nada" | "copiado" | "fallo";
const AVISO: Record<Resultado, string> = {
  nada: "",
  copiado: "Texto copiado. Pegalo en el chat que quieras.",
  fallo: "No se pudo copiar. Seleccioná el texto del mensaje y copialo a mano.",
};

/** «Copiar texto»: copia el mensaje, dice «Copiado» un rato y lo anuncia a los lectores de pantalla. */
export function CopiarTexto({ texto, className = "" }: { texto: string; className?: string }) {
  const [resultado, setResultado] = useState<Resultado>("nada");
  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(reloj.current), []);

  const alTocar = async () => {
    const ok = await copiar(texto);
    setResultado(ok ? "copiado" : "fallo");
    clearTimeout(reloj.current);
    if (ok) reloj.current = setTimeout(() => setResultado("nada"), 2500);
  };

  return (
    <>
      <button type="button" onClick={alTocar} className={`boton boton-secundario min-w-[9.75rem] gap-2 ${className}`}>
        {resultado === "copiado" ? <IconoHecho /> : <IconoCopiar />}
        {resultado === "copiado" ? "Copiado" : "Copiar texto"}
      </button>
      {resultado === "fallo" ? <p aria-hidden className="text-sm text-tinta-suave">{AVISO.fallo}</p> : null}
      <p role="status" aria-live="polite" className="sr-only">
        {AVISO[resultado]}
      </p>
    </>
  );
}
