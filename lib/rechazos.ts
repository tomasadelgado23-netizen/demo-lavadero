import type { TipoComando } from "./comandos";
import { adicionalDe, servicioDe } from "./negocio";
import { normalizarPatente } from "./patente";
import type { Rechazo } from "./sincronizacion/cola";
import type { Estado, LocalId } from "./tipos";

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
    return lavado?.patente ?? (normalizarPatente(carga?.patente ?? "") || "un auto");
  }
  if (tipo === "cargarAuto" || tipo === "pasarAuto") return normalizarPatente(texto(d.patente)) || "un auto";
  if (tipo === "cargarGasto" || tipo === "editarGasto" || tipo === "anularGasto") {
    const gasto = e?.gastos.find((g) => g.id === d.gastoId);
    if (gasto?.sueldo) return `el sueldo de ${gasto.sueldo.empleado}`;
    const concepto = gasto?.concepto ?? texto(d.concepto);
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

/**
 * El aviso de lo que no se guardó (QA total, S12): qué era y por qué. Con
 * varios, los nombra, y el motivo va si es el mismo para todos (o si todos son
 * de lo mismo: el primero arrastró a los demás).
 */
export function textoDeRechazos(rechazos: Rechazo[], e: Estado | null): string {
  const cosas = [...new Set(rechazos.map((r) => deQueEs(r, e, rechazos)))];
  const { motivo } = rechazos[0];
  if (rechazos.length === 1) return `No se guardó ${cosas[0]}: ${motivo}`;
  const partes = cosas.length > NOMBRADOS ? [...cosas.slice(0, NOMBRADOS), `${cosas.length - NOMBRADOS} más`] : cosas;
  const lista = [partes.slice(0, -1).join(", "), partes.at(-1)].filter(Boolean).join(" y ");
  const conMotivo = cosas.length === 1 || rechazos.every((r) => r.motivo === motivo);
  return `No se guardaron ${rechazos.length} cambios${conMotivo ? ` (${lista}): ${motivo}` : `: ${lista}.`}`;
}
