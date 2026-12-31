import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TotalTrabajo } from "@/components/ElegirTrabajo";
import { PanelSeguimiento } from "@/components/PanelSeguimiento";
import { delLocal } from "../cambios";
import type { Estado, LocalId } from "../tipos";

const nada = () => {};

/** El texto que se ve, sin etiquetas: así lo lee el dueño. Cada etiqueta separa; los comentarios de React, no. */
const texto = (html: string) =>
  html.replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

/** Clientes > Seguimiento: cuántas filas tiene «Se pasaron de su ritmo». */
export function filasDeSeguimiento(e: Estado, local: LocalId) {
  const html = renderToStaticMarkup(createElement(PanelSeguimiento, { estado: e, local, hacer: nada, verFicha: nada }));
  const [, seccion = ""] = html.split('id="perdidos"')[0].split('id="atrasados"');
  return seccion.match(/<li/g)?.length ?? 0;
}

/** Lo que dice el total del formulario de carga, sin tocarlo: el monto está en su campo (cola-y-carga, S4). */
export const totalDelFormulario = (props: Omit<ComponentProps<typeof TotalTrabajo>, "escrito" | "setEscrito">) =>
  texto(renderToStaticMarkup(createElement(TotalTrabajo, { ...props, escrito: undefined, setEscrito: nada })).replace(/<input[^>]*value="([^"]*)"[^>]*>/g, "$1")).trim();

/** Los avisos del seguimiento abiertos en el local, con los días que dice cada texto. */
export const avisosAbiertos = (e: Estado, local: LocalId) =>
  delLocal(e, local)
    .avisos.filter((a) => !a.resuelto && (a.tipo === "recontactar" || a.tipo === "recordatorio"))
    .map((a) => ({ id: a.id, clienteId: a.clienteId, tipo: a.tipo, texto: a.texto, dias: Number(a.texto.match(/hace (\d+) (días|que no viene)/)?.[1]) }));
