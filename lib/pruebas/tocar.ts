import { createElement, isValidElement, useState, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

/* Sin DOM (vitest en node): se toca un componente por los `props` de lo que dibuja. */

type Props = Record<string, unknown> & { children?: ReactNode };
export type Nodo = ReactElement<Props>;

/** Todos los elementos de lo dibujado, sin entrar a los componentes hijos. */
export function nodos(arbol: ReactNode): Nodo[] {
  if (Array.isArray(arbol)) return arbol.flatMap(nodos);
  if (!isValidElement<Props>(arbol)) return [];
  return [arbol, ...nodos(arbol.props.children)];
}

export function buscarNodo(arbol: ReactNode, cual: (n: Nodo) => boolean): Nodo {
  const n = nodos(arbol).find(cual);
  if (!n) throw new Error("no está en la pantalla");
  return n;
}
const textoDe = (n: ReactNode): string => (Array.isArray(n) ? n.map(textoDe).join("") : isValidElement<Props>(n) ? textoDe(n.props.children) : typeof n === "string" || typeof n === "number" ? String(n) : "");
export const boton = (arbol: ReactNode, texto: string) => buscarNodo(arbol, (n) => n.type === "button" && textoDe(n.props.children) === texto);
export const hayBoton = (arbol: ReactNode, texto: string) => nodos(arbol).some((n) => n.type === "button" && textoDe(n.props.children) === texto);

/** Un toque a los `t` ms. */
export const tocar = (arbol: ReactNode, texto: string, t = 0) => (boton(arbol, texto).props.onClick as (ev: unknown) => void)({ timeStamp: t });

/**
 * Dibuja el componente y hace cada paso sobre lo que quedó después del anterior
 * (React vuelve a dibujar si el estado cambia mientras dibuja). Devuelve lo último.
 */
export function usar<P>(Componente: (p: P) => ReactNode, props: P, ...pasos: ((arbol: ReactNode) => void)[]): ReactNode {
  let ultimo: ReactNode = null;
  function Espia() {
    const [paso, setPaso] = useState(0);
    ultimo = Componente(props);
    if (paso < pasos.length) {
      pasos[paso](ultimo);
      setPaso(paso + 1);
    }
    return ultimo;
  }
  renderToStaticMarkup(createElement(Espia));
  return ultimo;
}
