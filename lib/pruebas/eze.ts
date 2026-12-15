import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TotalTrabajo } from "@/components/ElegirTrabajo";
import { PanelSeguimiento } from "@/components/PanelSeguimiento";
import { PantallaClientes } from "@/components/PantallaClientes";
import { delLocal } from "../cambios";
import type { Estado, LocalId } from "../tipos";

const nada = () => {};

/** El texto que se ve, sin etiquetas: así lo lee el dueño. Cada etiqueta separa; los comentarios de React, no. */
const texto = (html: string) =>
  html.replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

/** Clientes, en su pestaña de entrada: el número que muestra la pestaña Seguimiento (0 si no muestra ninguno). */
export function cuentaDeLaPestana(e: Estado, local: LocalId): number {
  const html = renderToStaticMarkup(createElement(PantallaClientes, { estado: e, local, hacer: nada, verChat: nada }));
  const boton = html.match(/<button[^>]*>Seguimiento(.*?)<\/button>/)?.[1];
  if (boton === undefined) throw new Error("no está la pestaña Seguimiento");
  return Number(texto(boton).trim() || 0);
}

/** Clientes > Seguimiento: el número del título y las filas de «Se pasaron de su ritmo». */
export function listaDeSeguimiento(e: Estado, local: LocalId) {
  const html = renderToStaticMarkup(createElement(PanelSeguimiento, { estado: e, local, hacer: nada, verFicha: nada }));
  const seccion = html.slice(html.indexOf('id="atrasados"'), html.indexOf('id="perdidos"'));
  return {
    titulo: Number(texto(seccion).match(/Se pasaron de su ritmo \((\d+)\)/)?.[1]),
    filas: seccion.match(/<li/g)?.length ?? 0,
  };
}

/** Lo que dice el total del formulario de carga. */
export const totalDelFormulario = (props: ComponentProps<typeof TotalTrabajo>) =>
  texto(renderToStaticMarkup(createElement(TotalTrabajo, props))).trim();

/** Los avisos del seguimiento abiertos en el local, con los días que dice cada texto. */
export const avisosAbiertos = (e: Estado, local: LocalId) =>
  delLocal(e, local)
    .avisos.filter((a) => !a.resuelto && (a.tipo === "recontactar" || a.tipo === "recordatorio"))
    .map((a) => ({ id: a.id, clienteId: a.clienteId, tipo: a.tipo, texto: a.texto, dias: Number(a.texto.match(/hace (\d+) (días|que no viene)/)?.[1]) }));
