/**
 * El aviso de auto listo como se edita en Ajustes: texto suelto y datos que se
 * completan solos. Se guarda igual que siempre, con marcas como {patente}; el
 * dueño ve el dato de ejemplo, nunca la marca.
 */
export const DATOS_DEL_AVISO = [
  { marca: "saludo", nombre: "Saludo" },
  { marca: "patente", nombre: "Patente" },
  { marca: "negocio", nombre: "Negocio" },
  { marca: "local", nombre: "Local" },
  { marca: "trabajo", nombre: "Servicio" },
  { marca: "precio", nombre: "Precio" },
] as const;

export type ParteDelAviso = { texto: string } | { marca: string };

/** El texto guardado, en partes. Una marca que no existe queda como texto: así le llegaría al cliente. */
export const partesDelAviso = (aviso: string): ParteDelAviso[] =>
  aviso
    .split(/(\{\w+\})/)
    .filter((x) => x !== "")
    .map((x) => (DATOS_DEL_AVISO.some((d) => `{${d.marca}}` === x) ? { marca: x.slice(1, -1) } : { texto: x }));

/** Los datos que hoy no están en el aviso: los que se pueden agregar. */
export const datosQueFaltan = (aviso: string) => DATOS_DEL_AVISO.filter((d) => !aviso.includes(`{${d.marca}}`));

/** Lo que se usa de cada nodo del editor (en los tests no hay DOM). */
export type NodoDelAviso = { nodeType: number; nodeName: string; textContent: string | null; childNodes: Iterable<NodoDelAviso>; dataset?: Record<string, string | undefined> };

/** Lo que quedó escrito en el editor, con sus marcas. Un renglón puede ser un salto, un `<br>` o un bloque, según el navegador. */
export function leerAviso(raiz: NodoDelAviso): string {
  let t = "";
  for (const n of raiz.childNodes) {
    if (n.nodeType === 3) t += (n.textContent ?? "").replaceAll("\u00a0", " ");
    else if (n.dataset?.marca) t += `{${n.dataset.marca}}`;
    else if (n.nodeName === "BR") t += "\n";
    else {
      if (/^(DIV|P)$/.test(n.nodeName) && t !== "" && !t.endsWith("\n")) t += "\n";
      t += leerAviso(n);
    }
  }
  return t;
}
