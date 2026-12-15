import { DIA, diasEntre, inicioDelDia } from "./formato";
import { ABRE, CATEGORIAS_EN_ORDEN, DIAS_DORMIDO, LOCALES, MEDIOS, nombreMedio } from "./negocio";
import { normalizarPatente } from "./patente";
import { normalizarTelefono } from "./telefono";
import type { CategoriaId, Cliente, Estado, Gasto, Lavado, LocalId, MedioId, Mensaje } from "./tipos";

/** El último lavado terminado de cada cliente; con `local`, el último en ese local. */
export function ultimosLavados(e: Estado, local?: LocalId): Map<string, Lavado> {
  const mapa = new Map<string, Lavado>();
  for (const l of e.lavados) {
    if (local !== undefined && l.local !== local) continue;
    if (l.listo !== null && l.listo >= (mapa.get(l.clienteId)?.listo ?? 0)) mapa.set(l.clienteId, l);
  }
  return mapa;
}

export const ultimoLavado = (e: Estado, clienteId: string) => ultimosLavados(e).get(clienteId);

/** Los autos que se están lavando; el que entró primero, primero. */
export const enElLavadero = (e: Estado, local: LocalId) =>
  e.lavados.filter((l) => l.listo === null && l.local === local).sort((a, b) => a.entro - b.entro);

/** Los que se terminaron hoy en ese local: el aviso ya salió. El último, arriba. */
export const avisadosHoy = (e: Estado, local: LocalId) =>
  e.lavados
    .filter((l) => l.local === local && l.listo !== null && l.listo >= inicioDelDia(e.ahora) && l.listo <= e.ahora)
    .sort((a, b) => (b.listo ?? 0) - (a.listo ?? 0));

/**
 * Los clientes de un local: los que lavaron ahí o le escribieron a su WhatsApp.
 * El que fue a los dos aparece en los dos (S32).
 */
export function clientesDe(e: Estado, local: LocalId): Cliente[] {
  const { chats } = e.locales[local];
  const conLavado = new Set(e.lavados.filter((l) => l.local === local).map((l) => l.clienteId));
  return e.clientes.filter((c) => conLavado.has(c.id) || (chats[c.id]?.length ?? 0) > 0);
}

/** El chat del cliente con el WhatsApp de ese local. */
export const chatDe = (e: Estado, local: LocalId, clienteId: string): Mensaje[] => e.locales[local].chats[clienteId] ?? [];

/** Lo que espera al equipo de ese local, en el orden en que llegó. */
export const avisosAbiertos = (e: Estado, local: LocalId) => e.locales[local].avisos.filter((a) => !a.resuelto);

/**
 * Los clientes con ese celular, como lo escriba el encargado. Vacío si no es un
 * teléfono. De los dos locales: la persona es la misma.
 */
export function clientesConTelefono(e: Estado, entrada: string): Cliente[] {
  const telefono = normalizarTelefono(entrada);
  return telefono ? e.clientes.filter((c) => c.telefono === telefono) : [];
}

const sinAcentos = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/**
 * Lo primero que le pregunten al cliente trae su ficha: patente, teléfono o
 * nombre, enteros o un pedazo. Busca entre los clientes del local; sin texto, los trae a todos.
 */
export function buscarClientes(e: Estado, local: LocalId, texto: string): Cliente[] {
  const delLocal = clientesDe(e, local);
  if (texto.trim() === "") return delLocal;
  const patente = normalizarPatente(texto);
  const telefono = normalizarTelefono(texto);
  const digitos = texto.replace(/\D/g, "");
  const nombre = sinAcentos(texto);
  return delLocal.filter(
    (c) =>
      (patente !== "" && c.autos.some((a) => a.includes(patente))) ||
      (telefono !== null && c.telefono === telefono) ||
      (digitos.length >= 3 && c.telefono.includes(digitos)) ||
      (c.nombre !== null && sinAcentos(c.nombre).includes(nombre)),
  );
}

/** Todo lo que se le hizo al cliente (o a uno de sus autos) en ese local, lo último primero. */
export const historial = (e: Estado, local: LocalId, clienteId: string, patente?: string): Lavado[] =>
  e.lavados
    .filter((l) => l.clienteId === clienteId && l.local === local && (patente === undefined || l.patente === patente))
    .toSorted((a, b) => b.entro - a.entro);

export type Dormido = { cliente: Cliente; dias: number };

/** Los que no vienen hace más de 30 días, del que más falta al que menos. */
export function clientesDormidos(e: Estado): Dormido[] {
  const ultimos = ultimosLavados(e);
  const adentro = new Set(e.lavados.filter((l) => l.listo === null).map((l) => l.clienteId));
  return e.clientes
    .flatMap((cliente) => {
      const listo = ultimos.get(cliente.id)?.listo;
      if (!listo || adentro.has(cliente.id)) return [];
      const dias = diasEntre(listo, e.ahora);
      return dias > DIAS_DORMIDO ? [{ cliente, dias }] : [];
    })
    .sort((a, b) => b.dias - a.dias);
}

/** A quiénes se les puede mandar: ni bajas, ni promos en los últimos 30 días. */
export const destinatariosPromo = (e: Estado) =>
  clientesDormidos(e).filter(
    ({ cliente: c }) => !c.sinPromos && (c.promoEn === null || diasEntre(c.promoEn, e.ahora) > DIAS_DORMIDO),
  );

type Suma = { autos: number; total: number };
export type ResumenLocal = Suma & { local: LocalId; autosAntes: number; totalAntes: number };
export type Resumen = Omit<ResumenLocal, "local"> & { locales: ResumenLocal[] };

/**
 * Hoy contra el mismo día de la semana anterior HASTA LA MISMA HORA. Comparar
 * una tarde a medias contra un día entero daría siempre que se viene perdiendo.
 */
export function resumenDelDia(e: Estado): Resumen {
  const sumar = (desde: number, hasta: number, local: LocalId): Suma => {
    const listos = e.lavados.filter(
      (l) => l.local === local && l.listo !== null && l.listo >= desde && l.listo <= hasta,
    );
    return { autos: listos.length, total: listos.reduce((t, l) => t + l.importe, 0) };
  };
  const hoy = inicioDelDia(e.ahora);
  const locales = LOCALES.map((local) => {
    const antes = sumar(hoy - 7 * DIA, e.ahora - 7 * DIA, local);
    return { local, ...sumar(hoy, e.ahora, local), autosAntes: antes.autos, totalAntes: antes.total };
  });
  const suma = (campo: "autos" | "total" | "autosAntes" | "totalAntes") =>
    locales.reduce((t, l) => t + l[campo], 0);
  return {
    locales,
    autos: suma("autos"),
    total: suma("total"),
    autosAntes: suma("autosAntes"),
    totalAntes: suma("totalAntes"),
  };
}

const esDeHoy = (e: Estado, hora: number) => hora >= inicioDelDia(e.ahora) && hora < inicioDelDia(e.ahora) + DIA;

/** Sin `local`, de los dos. */
const enLocal = (local?: LocalId) => (x: { local: LocalId | "ambos" }) => local === undefined || x.local === local;

/** Terminados hoy que todavía no se pagaron; el que salió primero, primero. Con `local`, solo los de ese local. */
export const sinCobrar = (e: Estado, local?: LocalId) =>
  e.lavados
    .filter(enLocal(local))
    .filter((l) => l.listo !== null && !l.cobro && esDeHoy(e, l.listo))
    .sort((a, b) => (a.listo ?? 0) - (b.listo ?? 0));

/** Los autos cobrados hoy, el último cobro arriba: para corregir un toque equivocado. Con `local`, solo los de ese local. */
export const cobradosHoy = (e: Estado, local?: LocalId) =>
  e.lavados
    .filter(enLocal(local))
    .filter((l) => l.cobro && esDeHoy(e, l.cobro.hora))
    .sort((a, b) => (b.cobro?.hora ?? 0) - (a.cobro?.hora ?? 0));

/** Los gastos de hoy, el último arriba. Con `local`, solo los de ese local (sin los conjuntos). */
export const gastosDeHoy = (e: Estado, local?: LocalId) =>
  e.gastos.filter(enLocal(local)).filter((g) => esDeHoy(e, g.hora)).toReversed();

/** Los gastos conjuntos de hoy, el último arriba: de los dos locales, no salen de ninguna caja (S33). */
export const gastosConjuntosDeHoy = (e: Estado) => gastosDeHoy(e).filter((g) => g.local === "ambos");

export type CierreLocal = {
  local: LocalId;
  /** Los cuatro medios con su nombre, en el orden en que se muestran. */
  medios: { id: MedioId; nombre: string }[];
  porMedio: Record<MedioId, number>;
  cobrado: number;
  gastos: number;
  /** Los gastos pagados con la plata de la caja. */
  gastosEfectivo: number;
  porCategoria: Record<CategoriaId, number>;
  /** Efectivo cobrado menos los gastos en efectivo. */
  enCaja: number;
  /** Terminados hoy que todavía no se pagaron. */
  porCobrar: number;
  arqueo: ArqueoDelDia | null;
};
/** El arqueo de hoy, con el esperado del momento. */
export type ArqueoDelDia = {
  contado: number;
  nota: string | null;
  hora: number;
  /** Contado menos efectivo en caja: negativo si falta. */
  diferencia: number;
  /** Se cobró o se gastó en efectivo después de contar: hay que volver a contar. */
  cambioDespues: boolean;
};
/**
 * Los totales suman solo lo de cada local. `conjuntos`: los gastos conjuntos de
 * hoy, aparte; no están en `gastos` ni en el efectivo en caja (S33).
 */
export type Cierre = Omit<CierreLocal, "local" | "arqueo"> & { locales: CierreLocal[]; conjuntos: number };

/** La caja de hoy, calculada solo desde los cobros y los gastos cargados. */
export function cierreDelDia(e: Estado): Cierre {
  const hoy = (hora: number) => esDeHoy(e, hora);
  const sumar = (lavados: Lavado[]) => lavados.reduce((t, l) => t + l.importe, 0);
  const listaMedios = MEDIOS.map((id) => ({ id, nombre: nombreMedio(id) }));

  const locales = LOCALES.map((local): CierreLocal => {
    const delLocal = e.lavados.filter((l) => l.local === local);
    const cobrados = delLocal.filter((l) => l.cobro && hoy(l.cobro.hora));
    const porMedio = Object.fromEntries(
      MEDIOS.map((m) => [m, sumar(cobrados.filter((l) => l.cobro?.medio === m))]),
    ) as Record<MedioId, number>;
    const gastosLocal = gastosDeHoy(e).filter((g) => g.local === local);
    const gastar = (gastos: Gasto[]) => gastos.reduce((t, g) => t + g.monto, 0);
    const gastosEfectivo = gastar(gastosLocal.filter((g) => g.medio === "efectivo"));
    const porCategoria = Object.fromEntries(
      CATEGORIAS_EN_ORDEN.map((c) => [c, gastar(gastosLocal.filter((g) => g.categoria === c))]),
    ) as Record<CategoriaId, number>;
    const enCaja = porMedio.efectivo - gastosEfectivo;
    const contado = e.arqueos.find((a) => a.local === local && hoy(a.hora));
    const arqueo = contado
      ? {
          contado: contado.contado,
          nota: contado.nota,
          hora: contado.hora,
          diferencia: contado.contado - enCaja,
          cambioDespues:
            cobrados.some((l) => l.cobro?.medio === "efectivo" && l.cobro.hora > contado.hora) ||
            gastosLocal.some((g) => g.medio === "efectivo" && g.hora > contado.hora),
        }
      : null;
    return {
      local,
      medios: listaMedios,
      porMedio,
      cobrado: sumar(cobrados),
      gastos: gastar(gastosLocal),
      gastosEfectivo,
      porCategoria,
      enCaja,
      porCobrar: sumar(sinCobrar(e).filter((l) => l.local === local)),
      arqueo,
    };
  });

  const total = (f: (c: CierreLocal) => number) => locales.reduce((t, c) => t + f(c), 0);
  return {
    locales,
    medios: listaMedios,
    porMedio: Object.fromEntries(MEDIOS.map((m) => [m, total((c) => c.porMedio[m])])) as Record<MedioId, number>,
    cobrado: total((c) => c.cobrado),
    gastos: total((c) => c.gastos),
    gastosEfectivo: total((c) => c.gastosEfectivo),
    porCategoria: Object.fromEntries(
      CATEGORIAS_EN_ORDEN.map((k) => [k, total((c) => c.porCategoria[k])]),
    ) as Record<CategoriaId, number>,
    enCaja: total((c) => c.enCaja),
    porCobrar: total((c) => c.porCobrar),
    conjuntos: gastosConjuntosDeHoy(e).reduce((t, g) => t + g.monto, 0),
  };
}

const HORA = 3_600_000;

/** Autos terminados hoy en un local, hora por hora, desde que abre hasta la hora del reloj. */
export function autosPorHora(e: Estado, local: LocalId): { hora: number; autos: number }[] {
  const hoy = inicioDelDia(e.ahora);
  const ahora = Math.floor((e.ahora - hoy) / HORA);
  const listos = e.lavados.filter((l) => l.local === local && l.listo !== null && l.listo >= hoy && l.listo <= e.ahora);
  const horas: { hora: number; autos: number }[] = [];
  for (let h = ABRE / 60; h <= ahora; h++) {
    horas.push({ hora: h, autos: listos.filter((l) => Math.floor(((l.listo ?? 0) - hoy) / HORA) === h).length });
  }
  return horas;
}

export type Descuento = { porcentaje: number; motivo: string };

/** Cuántos lavados lleva el cliente en ese local, contando los que están adentro. */
export const lavadosDe = (e: Estado, local: LocalId, clienteId: string | null) =>
  clienteId === null ? 0 : e.lavados.filter((l) => l.clienteId === clienteId && l.local === local).length;

/**
 * El descuento del auto que se está por cargar en ese local. Las promos son del
 * local y no se suman: va la mejor. El descuento personal (la promo para los que
 * no vienen) vale en los dos y va al final, así ante un empate el cliente lo
 * conserva para otra vez.
 */
export function descuentoPara(e: Estado, local: LocalId, clienteId: string | null, patente: string): Descuento | null {
  const hoy = inicioDelDia(e.ahora);
  const candidatos = e.locales[local].promos.flatMap((p): Descuento[] => {
    if (p.tipo === "unDia") return p.dia === hoy ? [{ porcentaje: p.descuento, motivo: "promo del día" }] : [];
    if (p.tipo === "segundoAuto") {
      const otroHoy = e.lavados.some(
        (l) => l.clienteId === clienteId && l.local === local && l.patente !== patente && inicioDelDia(l.entro) === hoy,
      );
      return otroHoy ? [{ porcentaje: p.descuento, motivo: "segundo auto del día" }] : [];
    }
    const numero = lavadosDe(e, local, clienteId) + 1;
    return numero % p.cada === 0 ? [{ porcentaje: p.descuento, motivo: `lavado número ${numero}` }] : [];
  });
  const personal = clienteId === null ? null : (e.clientes.find((c) => c.id === clienteId)?.descuento ?? null);
  if (personal) candidatos.push({ porcentaje: personal, motivo: "promo para que vuelva" });
  return candidatos.reduce<Descuento | null>((mejor, d) => (mejor && mejor.porcentaje >= d.porcentaje ? mejor : d), null);
}

/** El auto dice de quién es; si es un auto nuevo, el teléfono dice si la persona ya vino. */
export const clienteDeLaCarga = (e: Estado, patenteEscrita: string, telefonoEscrito: string): Cliente | undefined => {
  const patente = normalizarPatente(patenteEscrita);
  const telefono = normalizarTelefono(telefonoEscrito);
  return e.clientes.find((c) => c.autos.includes(patente)) ?? (telefono ? e.clientes.find((c) => c.telefono === telefono) : undefined);
};

/** El descuento que se va a aplicar con lo escrito en la carga: el mismo que usa `cargarAuto`. */
export const descuentoDeLaCarga = (e: Estado, local: LocalId, patente: string, telefono: string) =>
  descuentoPara(e, local, clienteDeLaCarga(e, patente, telefono)?.id ?? null, normalizarPatente(patente));

/**
 * Los chats del WhatsApp de ese local, el que se movió último arriba. El id del
 * mensaje lleva el orden en que se escribió.
 */
export function conversaciones(e: Estado, local: LocalId): { cliente: Cliente; ultimo: Mensaje }[] {
  const orden = (m: Mensaje) => Number(m.id.slice(1));
  return e.clientes
    .flatMap((cliente) => {
      const ultimo = chatDe(e, local, cliente.id).at(-1);
      return ultimo ? [{ cliente, ultimo }] : [];
    })
    .sort((a, b) => orden(b.ultimo) - orden(a.ultimo));
}
