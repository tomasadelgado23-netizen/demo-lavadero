import { porcentajeDeLaCarga } from "./acciones/cambiar-servicio";
import type { DatosDe, TipoComando } from "./comandos";
import { descuentoDeLaCarga } from "./consultas";
import { pesos } from "./formato";
import { adicionalDe, precioCon, servicioDe } from "./negocio";
import { normalizarPatente } from "./patente";
import { leerPesos } from "./pesos";
import type { Rechazo } from "./sincronizacion/cola";
import type { Estado, LocalId, MedioId } from "./tipos";

/** Los cambios que son de una sola cosa. */
const COSA: Partial<Record<TipoComando, string>> = {
  arquear: "el conteo de la caja",
  editarHorario: "el horario",
  editarCupos: "los cupos",
  editarMinutosSecado: "los minutos de secado",
  editarNegocio: "el nombre del negocio",
  nombrarLocal: "el nombre del local",
  editarAvisoListo: "el aviso de listo",
  editarDiasCera: "los días de la cera",
  editarSeguimiento: "el seguimiento",
  restaurarCuentas: "las cuentas",
  crearPromo: "la promo",
  terminarPromo: "la promo",
  avisarPromo: "el aviso de la promo",
  mandarMensajeLibre: "el mensaje",
  mandarAPerdidos: "la promo a los perdidos",
};

const texto = (x: unknown) => (typeof x === "string" ? x.trim() : "");

/**
 * De qué es un cambio rechazado, con lo que se ve en la pantalla: la patente, el
 * gasto, el cliente. Sale de los datos del comando o del estado; si no está en
 * ninguno, «un auto». `todos`: la carga del auto pudo rechazarse en el mismo envío.
 */
function deQueEs({ comando }: Rechazo, e: Estado | null, todos: Rechazo[]): string {
  const { tipo } = comando;
  const d = comando.datos as Record<string, unknown>;
  // Al crear o editar, lo escrito va en `datos` o suelto.
  const adentro = (d.datos ?? {}) as Record<string, unknown>;
  const catalogo = e?.locales[d.local as LocalId]?.catalogo;
  const deCliente = (id: unknown) => {
    const c = e?.clientes.find((x) => x.id === id);
    return c ? (c.nombre ?? c.telefono) : null;
  };

  if ("lavadoId" in d) {
    const carga = todos.find((r) => r.comando.id === d.lavadoId)?.comando.datos as { patente?: string } | undefined;
    const lavado = [...(e?.lavados ?? []), ...(e?.anulados ?? [])].find((l) => l.id === d.lavadoId);
    const auto = lavado?.patente ?? (normalizarPatente(carga?.patente ?? "") || "un auto");
    return tipo === "cambiarHora" ? `la hora de ${auto}` : auto;
  }
  if (tipo === "cargarAuto" || tipo === "pasarAuto") return normalizarPatente(texto(d.patente)) || "un auto";
  if (tipo === "cargarGasto" || tipo === "editarGasto" || tipo === "anularGasto") {
    const gasto = e?.gastos.find((g) => g.id === d.gastoId);
    if (gasto?.sueldo) return `el sueldo de ${gasto.sueldo.empleado}`;
    const cargado = todos.find((r) => r.comando.id === d.gastoId)?.comando.datos as { concepto?: string; empleado?: string } | undefined;
    if (cargado?.empleado) return `el sueldo de ${texto(cargado.empleado)}`;
    const concepto = gasto?.concepto ?? (texto(d.concepto) || texto(cargado?.concepto));
    return concepto ? `el gasto ${concepto}` : "un gasto";
  }
  if (tipo === "pagarSueldo" || tipo === "editarSueldo") {
    const quien = e?.gastos.find((g) => g.id === d.sueldoId)?.sueldo?.empleado ?? (texto(d.empleado) || texto(adentro.empleado));
    return quien ? `el sueldo de ${quien}` : "un sueldo";
  }
  if ("clienteId" in d || tipo === "altaCliente") {
    const quien = deCliente(d.clienteId) ?? texto(d.nombre);
    return quien ? `la ficha de ${quien}` : "un cliente";
  }
  if ("avisoId" in d) {
    const quien = deCliente(e?.locales[d.local as LocalId]?.avisos.find((a) => a.id === d.avisoId)?.clienteId);
    return quien ? `el aviso de ${quien}` : "un aviso";
  }
  if (tipo === "crearServicio" || tipo === "editarServicio" || tipo === "ofrecerServicio" || tipo === "moverServicio")
    return `el servicio ${(catalogo && servicioDe(catalogo, texto(d.servicio))?.nombre) ?? texto(adentro.nombre)}`.trim();
  if (tipo === "crearAdicional" || tipo === "editarAdicional" || tipo === "ofrecerAdicional" || tipo === "moverAdicional")
    return `el adicional ${(catalogo && adicionalDe(catalogo, texto(d.extra))?.nombre) ?? texto(adentro.nombre)}`.trim();
  if (tipo === "agregarCuenta" || tipo === "editarCuenta" || tipo === "quitarCuenta") return `la cuenta ${texto(d.anterior ?? d.nombre)}`.trim();
  return COSA[tipo] ?? "un cambio";
}

/** Cuántos se nombran; los demás, «y 2 más». */
const NOMBRADOS = 3;

const CON_MEDIO: Record<MedioId, string> = { efectivo: "en efectivo", transferencia: "por transferencia", debito: "con débito", credito: "con crédito" };

/** El importe de un cobro rechazado: el escrito al cobrar o el del auto. Si también se rechazaron su carga o su cambio de servicio, sale de esos datos. */
function importeDelCobro(r: Rechazo, e: Estado | null, todos: Rechazo[]): number | undefined {
  const d = r.comando.datos as DatosDe<"cobrar">;
  if (d.importe !== undefined) return d.importe;
  const lavado = [...(e?.lavados ?? []), ...(e?.anulados ?? [])].find((l) => l.id === d.lavadoId);
  const carga = todos.find((x) => x.comando.id === d.lavadoId)?.comando.datos as DatosDe<"cargarAuto"> | undefined;
  const cambio = todos
    .slice(0, todos.indexOf(r))
    .findLast((x) => x.comando.tipo === "cambiarServicio" && (x.comando.datos as DatosDe<"cambiarServicio">).lavadoId === d.lavadoId)?.comando.datos as DatosDe<"cambiarServicio"> | undefined;
  if (!cambio && (lavado || carga?.importe !== undefined)) return lavado?.importe ?? carga?.importe;
  const catalogo = e?.locales[(lavado ?? carga)?.local as LocalId]?.catalogo;
  const servicio = cambio?.servicio ?? carga?.servicio;
  if (!e || !catalogo || !servicio) return undefined;
  const porcentaje = lavado ? porcentajeDeLaCarga(catalogo, lavado) : carga ? descuentoDeLaCarga(e, carga.local, texto(carga.patente), texto(carga.telefono))?.porcentaje : null;
  return precioCon(catalogo, servicio, cambio?.extras ?? carga?.extras ?? [], porcentaje ?? null);
}

/** «Cobro de DC333CC, $31.000 en efectivo», si es plata (QA 31/12, S3); si no, `null`. */
function plata(r: Rechazo, e: Estado | null, todos: Rechazo[]): string | null {
  const { tipo } = r.comando;
  const d = r.comando.datos as Record<string, unknown>;
  const frase = (que: string, monto: number | undefined, medio: unknown) =>
    [que, [monto === undefined ? "" : pesos(monto), CON_MEDIO[medio as MedioId] ?? ""].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  // «el gasto Hielo», «un sueldo»: sin el artículo.
  const cosa = deQueEs(r, e, todos).replace(/^(?:el|un) /, "");

  if (tipo === "cobrar") return frase(`Cobro de ${deQueEs(r, e, todos)}`, importeDelCobro(r, e, todos), d.medio);
  if (tipo === "deshacerCobro") {
    const lavado = e?.lavados.find((l) => l.id === d.lavadoId);
    return frase(`Anulación del cobro de ${deQueEs(r, e, todos)}`, lavado?.importe, lavado?.cobro?.medio);
  }
  const escrito = (x: Record<string, unknown>) => {
    const leido = leerPesos(texto(x.monto));
    return [leido.ok ? leido.pesos : undefined, x.medio] as const;
  };
  if (tipo === "cargarGasto" || tipo === "pagarSueldo") return frase(cosa.charAt(0).toUpperCase() + cosa.slice(1), ...escrito(d));
  if (tipo === "editarGasto" || tipo === "editarSueldo") return frase(`Corrección del ${cosa}`, ...escrito((d.datos ?? {}) as Record<string, unknown>));
  if (tipo === "anularGasto") {
    const gasto = e?.gastos.find((g) => g.id === d.gastoId);
    const cargado = todos.find((x) => x.comando.id === d.gastoId)?.comando.datos as Record<string, unknown> | undefined;
    return frase(`Anulación del ${cosa}`, ...(gasto ? ([gasto.monto, gasto.medio] as const) : escrito(cargado ?? {})));
  }
  return null;
}

/** «a, b y c»; pasados los `NOMBRADOS`, «a, b, c y 2 más». */
function enumerar(cosas: string[]): string {
  const partes = cosas.length > NOMBRADOS ? [...cosas.slice(0, NOMBRADOS), `${cosas.length - NOMBRADOS} más`] : cosas;
  return [partes.slice(0, -1).join(", "), partes.at(-1)].filter(Boolean).join(" y ");
}

/**
 * El aviso de lo que no se guardó (QA total, S12): qué era y por qué. Con
 * varios, los nombra, y el motivo va si es el mismo para todos (o si todos son
 * de lo mismo: el primero arrastró a los demás). Si hay plata, va primero, cada
 * cobro, gasto o sueldo con su monto y su medio (QA 31/12, S3).
 */
export function textoDeRechazos(rechazos: Rechazo[], e: Estado | null): string {
  const cosas = [...new Set(rechazos.map((r) => deQueEs(r, e, rechazos)))];
  const { motivo } = rechazos[0];
  const conMotivo = cosas.length === 1 || rechazos.every((r) => r.motivo === motivo);
  const dePlata = rechazos.map((r) => plata(r, e, rechazos));
  const montos = dePlata.filter((x) => x !== null);
  if (montos.length > 0) {
    const resto = [...new Set(rechazos.filter((_, i) => dePlata[i] === null).map((r) => deQueEs(r, e, rechazos)))];
    const mas = montos.length - NOMBRADOS;
    return [
      rechazos.length === 1 ? "No se guardó 1 cambio." : `No se guardaron ${rechazos.length} cambios.`,
      ...montos.slice(0, NOMBRADOS).map((m) => `${m}.`),
      mas > 0 ? `Y ${mas} ${mas === 1 ? "cobro, gasto o sueldo" : "cobros, gastos o sueldos"} más.` : "",
      resto.length > 0 ? `También: ${enumerar(resto)}.` : "",
      conMotivo ? motivo : "",
    ].filter(Boolean).join(" ");
  }
  if (rechazos.length === 1) return `No se guardó ${cosas[0]}: ${motivo}`;
  const lista = enumerar(cosas);
  return `No se guardaron ${rechazos.length} cambios${conMotivo ? ` (${lista}): ${motivo}` : `: ${lista}.`}`;
}
