import { delLocal } from "../cambios";
import { descuentoPara } from "../consultas";
import { SERVICIO_DETAILING, detailingLibre } from "../detailing";
import { estadoDe, lugaresLibres } from "../lugares";
import { adicionalDe, nombreLocal, precioCon, servicioDe } from "../negocio";
import { ERROR_MODELO, ERROR_SALIDA, leerModelo, leerSalida } from "../salida";
import { cortarEnLosDos } from "../seguimiento";
import type { Cliente, Estado, ExtraId, Lavado, LocalId, ServicioId } from "../tipos";
import { anularLavado } from "./anular";
import { nombrarCliente } from "./clientes";
import { datosDelCliente } from "./datos-cliente";

export type DatosAuto = {
  patente: string;
  telefono: string;
  servicio: ServicioId | null;
  local: LocalId;
  extras?: ExtraId[];
  /** La fija del cliente. Sin tocar (`undefined`), se queda la que ya tenía. */
  nota?: string;
  /** La de esta visita: queda en el lavado y no vuelve la próxima. */
  notaVisita?: string;
  /**
   * Obligatorio si el cliente es nuevo o no tenemos su nombre. Si ya lo tenemos,
   * vacío lo deja como está y otro nombre lo corrige en su ficha (S1).
   */
  nombre?: string;
  /** Opcional: como lo reconoce el equipo, «Mobi», «Gol» (reunión 16/12, S6). */
  modelo?: string;
  /** A qué hora de hoy lo retira, «18:30». Ordena la fila de espera (S5). Que sea obligatoria lo mira `admitir` (`faltaHora`), no esta función. */
  salida?: string;
  /** «Espera en el local»: el cliente se queda; va con la hora sugerida en `salida`. */
  esperaEnLocal?: boolean;
  /** Cuánto va a tardar hasta estar listo, en minutos y con el secado incluido. Qué valores entran lo mira `admitir` (`duracionInvalida`). */
  duracion?: number;
  /** Va a la pestaña Detailing, con su cupo (reunión 16/12, S3). Elegir el servicio «Detailing» también lo marca. */
  detailing?: boolean;
  /** Queda en la cola hasta que se toque «Lavar» (cola-y-carga, S1). Los comandos de antes no lo traen: entran solos si hay lugar. */
  colaManual?: boolean;
  /** El total escrito a mano, si no es el calculado (cola-y-carga, S4). Qué valores entran lo mira `admitir` (`importeInvalido`). */
  importe?: number;
};
export type ErroresAuto = Partial<Record<"patente" | "telefono" | "nombre" | "servicio" | "extras" | "modelo" | "salida" | "importe", string>>;
/** `esperando`: quedó en la cola (S13). */
export type ResultadoCarga = { ok: true; estado: Estado; esperando: boolean } | { ok: false; errores: ErroresAuto };

/**
 * `origen`: el id del comando. El lavado lleva ese id y el cliente nuevo,
 * `${origen}:cliente`: así salen iguales en cualquier equipo. Sin él, los de la secuencia.
 */
export function cargarAuto(antes: Estado, datos: DatosAuto, origen?: string): ResultadoCarga {
  let e = antes;
  // Solo una patente argentina, celular y nombre (S1).
  const { patente, telefono, nombre, conocido, errores: delCliente } = datosDelCliente(e, datos);
  const { servicio, local, extras = [] } = datos;
  const sinTerminar = patente === "" ? [] : e.lavados.filter((l) => l.patente === patente && l.listo === null);
  // En espera en el otro local, nunca empezó a lavarse: quedó olvidado y no traba esta carga (QA 31/12, S1).
  const olvidado = (l: Lavado) => l.local !== local && estadoDe(l) === "esperando";
  const adentro = sinTerminar.find((l) => !olvidado(l));

  const errores: ErroresAuto = { ...delCliente };
  if (!errores.patente && adentro) errores.patente = `Ese auto ya está adentro, en ${nombreLocal(e, adentro.local)}.`;
  if (!servicio) errores.servicio = "Elegí un servicio.";
  // Solo lo que ese local ofrece hoy: lo que dejó de ofrecerse o es del otro local no se carga (S37).
  const { catalogo } = delLocal(e, local);
  if (servicio && !servicioDe(catalogo, servicio)?.activo) errores.servicio = `Ese servicio no se ofrece en ${nombreLocal(e, local)}.`;
  if (extras.some((x) => !adicionalDe(catalogo, x)?.activo)) errores.extras = `Ese adicional no se ofrece en ${nombreLocal(e, local)}.`;
  const modelo = leerModelo(datos.modelo ?? "");
  const salida = leerSalida(datos.salida ?? "", e.ahora);
  if (modelo === undefined) errores.modelo = ERROR_MODELO;
  if (Number.isNaN(salida)) errores.salida = ERROR_SALIDA;
  if (Object.keys(errores).length > 0 || !telefono || !servicio) return { ok: false, errores };

  // Solo con la carga ya válida: sale de la espera del otro local. Antes esto se rechazaba, así que nada de lo ya aceptado pasa por acá.
  for (const l of sinTerminar) {
    // Esta carga es anterior y llegó tarde, de un equipo sin internet: el que llegó después sí está.
    if (l.entro > e.ahora) continue;
    const r = anularLavado(e, l.id, `Se cargó en ${nombreLocal(e, local)}`);
    if (r.ok) e = r.estado;
  }

  const id = conocido?.id ?? (origen ? `${origen}:cliente` : `n${e.secuencia}`);
  const nota = datos.nota === undefined ? (conocido?.nota ?? null) : datos.nota.trim() || null;
  const nuevo: Cliente = {
    id, autos: [patente], telefono, nombre: null, habitual: false, sinPromos: false, descuento: null, promoEn: null, nota,
  };
  const descuento = descuentoPara(e, local, conocido?.id ?? null, patente);
  // Con `colaManual` espera siempre; sin ella, solo con todos los lugares ocupados (S13). El detailing espera por su cupo (S3).
  const detailing = datos.detailing === true || servicio === SERVICIO_DETAILING;
  const colaManual = datos.colaManual === true && !detailing;
  const esperando = detailing ? detailingLibre(e, local) === 0 : colaManual || lugaresLibres(e, local) === 0;
  const calculado = precioCon(catalogo, servicio, extras, descuento?.porcentaje ?? null);
  const usoPersonal = descuento !== null && descuento.porcentaje === conocido?.descuento && descuento.motivo === "promo para que vuelva";
  const estado: Estado = {
    ...e,
    secuencia: e.secuencia + 1,
    // El descuento personal se gasta solo si fue el que se usó. Deja de ser "habitual" para
    // que, al adelantar el reloj, sea el cliente que no volvió.
    clientes: conocido
      ? e.clientes.map((c) =>
          c.id === id
            ? { ...c, autos: c.autos.includes(patente) ? c.autos : [...c.autos, patente], telefono, nota, habitual: false, descuento: usoPersonal ? null : c.descuento }
            : c,
        )
      : [...e.clientes, nuevo],
    lavados: [
      ...e.lavados,
      {
        id: origen ?? `l${e.secuencia}`,
        clienteId: id,
        patente,
        local,
        servicio,
        extras,
        // Los precios del local donde se carga, salvo que se haya escrito a mano.
        importe: datos.importe ?? calculado,
        ...(datos.importe !== undefined ? { precioCalculado: calculado } : {}),
        entro: e.ahora,
        ...(modelo ? { modelo } : {}),
        ...(datos.notaVisita?.trim() ? { notaVisita: datos.notaVisita.trim() } : {}),
        ...(salida !== null ? { salida } : {}),
        ...(datos.duracion !== undefined && !detailing ? { duracion: datos.duracion } : {}),
        ...(datos.esperaEnLocal === true ? { esperaEnLocal: true as const } : {}),
        ...(detailing ? { detailing: true as const } : {}),
        ...(esperando ? { esperando: true as const } : {}),
        ...(colaManual ? { colaManual: true as const } : {}),
        listo: null,
        cobro: null,
      },
    ],
  };
  // Volvió: los avisos del seguimiento de este cliente desaparecen en los dos locales (S36).
  const nombrado = nombre ? nombrarCliente(estado, id, nombre) : estado;
  return { ok: true, estado: cortarEnLosDos(nombrado, id), esperando };
}
