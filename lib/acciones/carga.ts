import { marcarLlegada } from "../agenda";
import { cambiarLocal, delLocal, pasarUnMinuto } from "../cambios";
import { clienteDeLaCarga, descuentoPara } from "../consultas";
import { adicionalDe, nombreLocal, precioCon, servicioDe } from "../negocio";
import { analizarPatente } from "../patente";
import { cortarEnLosDos } from "../seguimiento";
import { normalizarTelefono } from "../telefono";
import type { Cliente, Estado, ExtraId, LocalId, ServicioId } from "../tipos";
import { nombrarCliente } from "./clientes";

export type DatosAuto = {
  patente: string;
  telefono: string;
  servicio: ServicioId | null;
  local: LocalId;
  extras?: ExtraId[];
  /** Sin tocar (`undefined`), se queda la nota que el cliente ya tenía. */
  nota?: string;
  /**
   * Obligatorio si el cliente es nuevo o no tenemos su nombre. Si ya lo tenemos,
   * vacío lo deja como está y otro nombre lo corrige en su ficha (S1).
   */
  nombre?: string;
};
export type ErroresAuto = Partial<Record<"patente" | "telefono" | "nombre" | "servicio" | "extras", string>>;
export type ResultadoCarga = { ok: true; estado: Estado } | { ok: false; errores: ErroresAuto };

export function cargarAuto(e: Estado, datos: DatosAuto): ResultadoCarga {
  const analizada = analizarPatente(datos.patente);
  const patente = analizada.normalizada;
  const nombre = datos.nombre?.trim() ?? "";
  const telefono = normalizarTelefono(datos.telefono);
  const { servicio, local, extras = [] } = datos;
  const conocido = clienteDeLaCarga(e, patente, telefono ?? "");
  const adentro = patente !== "" && e.lavados.find((l) => l.patente === patente && l.listo === null);

  const errores: ErroresAuto = {};
  // Solo AAA 000 o AA 000 AA: lo demás frena la carga (S1).
  if (analizada.error) errores.patente = analizada.error;
  else if (adentro) errores.patente = `Ese auto ya está adentro, en ${nombreLocal(adentro.local)}.`;
  if (!telefono) errores.telefono = "Poné el celular con característica, por ejemplo 351 555 1234.";
  // Que ningún cliente quede solo con el teléfono: el nombre se pide si no lo sabemos.
  if (!nombre && !conocido?.nombre) errores.nombre = "Poné el nombre del cliente.";
  if (!servicio) errores.servicio = "Elegí un servicio.";
  // Solo lo que ese local ofrece hoy: lo que dejó de ofrecerse o es del otro local no se carga (S37).
  const { catalogo } = delLocal(e, local);
  if (servicio && !servicioDe(catalogo, servicio)?.activo) errores.servicio = `Ese servicio no se ofrece en ${nombreLocal(local)}.`;
  if (extras.some((x) => !adicionalDe(catalogo, x)?.activo)) errores.extras = `Ese adicional no se ofrece en ${nombreLocal(local)}.`;
  if (Object.keys(errores).length > 0 || !telefono || !servicio) return { ok: false, errores };

  const id = conocido?.id ?? `n${e.secuencia}`;
  const nota = datos.nota === undefined ? (conocido?.nota ?? null) : datos.nota.trim() || null;
  const nuevo: Cliente = {
    id, autos: [patente], telefono, nombre: null, habitual: false, sinPromos: false, descuento: null, promoEn: null, nota,
  };
  const base = pasarUnMinuto(e);
  const descuento = descuentoPara(e, local, conocido?.id ?? null, patente);
  const usoPersonal = descuento !== null && descuento.porcentaje === conocido?.descuento && descuento.motivo === "promo para que vuelva";
  const estado: Estado = {
    ...base,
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
        id: `l${e.secuencia}`,
        clienteId: id,
        patente,
        local,
        servicio,
        extras,
        // Los precios del local donde se carga.
        importe: precioCon(catalogo, servicio, extras, descuento?.porcentaje ?? null),
        entro: base.ahora,
        listo: null,
        cobro: null,
      },
    ],
  };
  // Volvió: los avisos del seguimiento de este cliente desaparecen en los dos locales (S36).
  const activo = cambiarLocal(estado, local, { clienteActivo: id });
  const nombrado = nombre ? nombrarCliente(activo, id, nombre) : activo;
  // Si tenía reserva hoy en este local, llegó: su auto ocupa el lugar de la reserva (S2).
  return { ok: true, estado: marcarLlegada(cortarEnLosDos(nombrado, id), local, id, `l${e.secuencia}`) };
}
