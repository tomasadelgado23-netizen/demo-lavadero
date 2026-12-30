import { veTodo } from "@/lib/acceso";
import type { Comando, DatosDe, TipoComando } from "@/lib/comandos";
import type { Estado, LocalDelGasto, LocalId, Rol } from "@/lib/tipos";

/**
 * Qué toca cada comando y quién lo puede mandar (S3, D2). El local sale de
 * los datos del comando o de lo que nombra (el lavado, el gasto), nunca de
 * `c.local`: ese lo pone el equipo y no prueba nada.
 */

/** Lo que el dueño arma para el negocio: el nombre (del negocio y de cada local), las cuentas, el catálogo, los ajustes de cada local y el alta de clientes de la planilla. */
const SOLO_DUENO = new Set<TipoComando>([
  "editarNegocio",
  "nombrarLocal",
  "agregarCuenta",
  "editarCuenta",
  "quitarCuenta",
  "restaurarCuentas",
  "crearServicio",
  "editarServicio",
  "ofrecerServicio",
  "crearAdicional",
  "editarAdicional",
  "ofrecerAdicional",
  "editarHorario",
  "editarCupos",
  "editarMinutosSecado",
  "editarAvisoListo",
  "editarDiasCera",
  "editarSeguimiento",
  "altaCliente",
]);

/** Los locales que toca (vacío: algo compartido o general). `undefined`: lo nombrado no existe (o no es de ese local). */
type Toca = (LocalDelGasto | undefined)[];

const delLavado = (e: Estado, id: string): Toca => [e.lavados.find((l) => l.id === id)?.local];
const delGasto = (e: Estado, id: string): Toca => [e.gastos.find((g) => g.id === id)?.local];
const suLocal = (_e: Estado, d: { local: LocalId }): Toca => [d.local];
const ninguno = (): Toca => [];
/** Lo nombrado tiene que estar en el local de los datos: un aviso de L2 no se toca con `local: 1`. */
const siEsta = (d: { local: LocalId }, esta: boolean): Toca => [esta ? d.local : undefined];
const delAviso = (e: Estado, d: { local: LocalId; avisoId: string }) => siEsta(d, e.locales[d.local].avisos.some((a) => a.id === d.avisoId));
const conPromo = (e: Estado, d: { local: LocalId; promoId: string }) => siEsta(d, e.locales[d.local].promos.some((p) => p.id === d.promoId));
const conServicio = (e: Estado, d: { local: LocalId; servicio: string }) => siEsta(d, e.locales[d.local].catalogo.servicios.some((s) => s.id === d.servicio));
const conExtra = (e: Estado, d: { local: LocalId; extra: string }) => siEsta(d, e.locales[d.local].catalogo.extras.some((x) => x.id === d.extra));

const TOCA: { [T in TipoComando]: (e: Estado, d: DatosDe<T>) => Toca } = {
  cargarAuto: suLocal,
  pasarASecado: (e, d) => delLavado(e, d.lavadoId),
  marcarListo: (e, d) => delLavado(e, d.lavadoId),
  anularLavado: (e, d) => delLavado(e, d.lavadoId),
  volverEtapa: (e, d) => delLavado(e, d.lavadoId),
  cambiarServicio: (e, d) => delLavado(e, d.lavadoId),
  cobrar: (e, d) => delLavado(e, d.lavadoId),
  deshacerCobro: (e, d) => delLavado(e, d.lavadoId),
  cargarGasto: (_e, d) => [d.local],
  // Moverlo de local toca los dos.
  editarGasto: (e, d) => [...delGasto(e, d.gastoId), d.datos.local],
  anularGasto: (e, d) => delGasto(e, d.gastoId),
  arquear: suLocal,
  crearServicio: suLocal,
  editarServicio: conServicio,
  ofrecerServicio: conServicio,
  crearAdicional: suLocal,
  editarAdicional: conExtra,
  ofrecerAdicional: conExtra,
  editarHorario: suLocal,
  editarCupos: suLocal,
  editarMinutosSecado: suLocal,
  editarNegocio: ninguno,
  nombrarLocal: suLocal,
  editarAvisoListo: suLocal,
  editarDiasCera: suLocal,
  editarSeguimiento: suLocal,
  agregarCuenta: ninguno,
  editarCuenta: ninguno,
  quitarCuenta: ninguno,
  restaurarCuentas: ninguno,
  crearPromo: suLocal,
  terminarPromo: conPromo,
  // «Traé tu auto» no es una promo guardada: es el mensaje con el horario.
  avisarPromo: (e, d) => (d.promoId === "traeTuAuto" ? [d.local] : conPromo(e, d)),
  mandarMensajeLibre: suLocal,
  mandarAPerdidos: suLocal,
  // Los clientes son de los dos locales (S3).
  nombrarCliente: ninguno,
  corregirTelefono: ninguno,
  pasarAuto: ninguno,
  recibirPromos: ninguno,
  altaCliente: ninguno,
  resolverAviso: delAviso,
  darDeBaja: delAviso,
  ofrecerPremium: delAviso,
  aprobarRecordatorio: delAviso,
  mandarPromoRecontacto: delAviso,
  escribirle: delAviso,
  cerrarDia: ninguno,
};

const tocaDe = (e: Estado, c: Comando): Toca => (TOCA[c.tipo] as (e: Estado, d: unknown) => Toca)(e, c.datos);

/**
 * El local que toca el comando, para guardarlo en la acción. `null`: algo
 * compartido (clientes) o general (el nombre del negocio), o lo nombrado no existe.
 */
export function localQueToca(e: Estado, c: Comando): LocalId | null {
  return tocaDe(e, c).find((l): l is LocalId => l === 1 || l === 2) ?? null;
}

/** Lo que hace solo el servidor (el cierre de las 21, S5): ningún equipo lo puede mandar, ni el dueño. */
const SOLO_SISTEMA = new Set<TipoComando>(["cerrarDia"]);

export const SOLO_EL_DUENO = "Eso lo cambia solo el dueño.";
export const SOLO_EL_SISTEMA = "Eso lo hace solo el sistema.";
export const DE_OTRO_LOCAL = "Eso es de otro local.";
export const NO_EXISTE = "Eso ya no está (o no es de ese local).";

/**
 * Si el rol puede mandar el comando: `null` si puede, o el motivo. Lo que
 * nombra algo que no existe en ese local no entra para nadie. El dueño y el
 * desarrollador pueden todo (menos lo del sistema); el encargado, su local y lo compartido. El
 * sistema (`"sistema"`), solo el cierre de las 21.
 */
export function autorizar(rol: Rol | "sistema", e: Estado, c: Comando): string | null {
  // El sistema hace solo lo suyo, y lo suyo no lo hace nadie más.
  if (SOLO_SISTEMA.has(c.tipo) !== (rol === "sistema")) return SOLO_EL_SISTEMA;
  if (rol === "sistema") return null;
  const toca = tocaDe(e, c);
  if (toca.includes(undefined)) return veTodo(rol) || !SOLO_DUENO.has(c.tipo) ? NO_EXISTE : SOLO_EL_DUENO;
  if (veTodo(rol)) return null;
  if (SOLO_DUENO.has(c.tipo)) return SOLO_EL_DUENO;
  // Un gasto conjunto («ambos») es del dueño.
  if (toca.includes("ambos")) return SOLO_EL_DUENO;
  return toca.some((l) => l !== undefined && l !== rol) ? DE_OTRO_LOCAL : null;
}
