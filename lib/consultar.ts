import { normalizar, type Tema } from "./interprete";
import * as mensajes from "./mensajes";
import { LOCALES, adicionalesOfrecidos, minutosDeLavado, serviciosOfrecidos } from "./negocio";
import type { Adicional, Catalogo, Horario, LocalId, Servicio } from "./tipos";

/**
 * Contesta las consultas comunes (T9) con el catálogo y el horario del local al
 * que escribió: solo lo que ofrece hoy. Si pregunta por algo que no está en el
 * catálogo, `null`: lo contesta una persona. El bot no inventa.
 */
export type Consulta = { temas: Tema[]; texto: string; objeto: string };
type Cosa = Servicio | Adicional;

/** Cómo lo dice la gente y cómo está escrito en el catálogo. */
const SINONIMOS: Record<string, string> = {
  tapizado: "butacas", tapizados: "butacas", tapiceria: "butacas", tapices: "butacas", asientos: "butacas",
  encerado: "cera", encerar: "cera", techo: "cielo", alfombra: "piso", alfombras: "piso",
  faros: "optica", opticas: "optica", extintor: "matafuego",
};
/** Palabras que no dicen qué trabajo es. */
const VACIAS = new Set(["limpieza", "limpiar", "lavado", "lavados", "lavar", "lavaje", "servicio", "servicios", "auto", "autos", "coche", "tambien", "algo", "completo", "todo", "para", "como"]);
const raiz = (palabra: string) => (palabra.length > 4 ? palabra.replace(/(es|s)$/, "") : palabra);
const palabras = (texto: string) =>
  normalizar(texto).split(" ").filter((p) => p.length >= 4 && !VACIAS.has(p)).map((p) => raiz(SINONIMOS[p] ?? p));

/** Los que nombra por su nombre. Si dice «super premium», no también el «premium». */
function nombrados<T extends Cosa>(cosas: T[], texto: string): T[] {
  const nombre = (x: Cosa) => normalizar(x.nombre);
  const hay = cosas.filter((x) => ` ${texto} `.includes(` ${nombre(x)} `));
  return hay.filter((x) => !hay.some((y) => y !== x && nombre(y).includes(nombre(x))));
}

/** Lo que coincide con «¿hacen X?»: por nombre o por lo que dice que incluye. Vacío si no dijo nada concreto; `null` si no está. */
function quePide(cosas: Cosa[], objeto: string): Cosa[] | null {
  const porNombre = nombrados(cosas, objeto);
  if (porNombre.length > 0) return porNombre;
  const buscadas = palabras(objeto);
  if (buscadas.length === 0) return [];
  const coinciden = cosas.filter((x) => {
    const propias = new Set(palabras(`${x.nombre} ${"descripcion" in x ? x.descripcion : ""}`));
    return buscadas.some((p) => propias.has(p));
  });
  return coinciden.length > 0 ? coinciden : null;
}

export function contestarConsulta(datos: { catalogo: Catalogo; horario: Horario }, local: LocalId, c: Consulta): string | null {
  const servicios = serviciosOfrecidos(datos.catalogo);
  const adicionales = adicionalesOfrecidos(datos.catalogo);
  const todo: Cosa[] = [...servicios, ...adicionales];
  const listaDePrecios = () => mensajes.precios(local, servicios, adicionales);
  const respuestas: Record<Tema, () => string | null> = {
    precios: () => {
      const nombra = nombrados(todo, c.texto);
      return nombra.length > 0 ? mensajes.detalle(nombra) : listaDePrecios();
    },
    hacen: () => {
      const pide = quePide(todo, c.objeto);
      if (pide === null) return null;
      return pide.length > 0 ? mensajes.loHacemos(pide) : listaDePrecios();
    },
    horario: () => mensajes.horario(local, datos.horario),
    donde: () => mensajes.donde(local, LOCALES.find((l) => l !== local) ?? local),
    pago: () => mensajes.pago,
    demora: () => {
      const nombra = nombrados(servicios, c.texto);
      const cuales = (nombra.length > 0 ? nombra : servicios).map((s) => ({ nombre: s.nombre, minutos: minutosDeLavado(s.id) }));
      return mensajes.demora(cuales, nombra.length > 0);
    },
  };
  const partes = c.temas.map((tema) => respuestas[tema]());
  // Ante la duda, una persona: si una parte no se puede contestar, no se contesta a medias.
  if (partes.some((p) => p === null)) return null;
  return mensajes.conInvitacion(partes as string[]);
}
