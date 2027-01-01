import { cargarAuto, type DatosAuto, type ErroresAuto } from "@/lib/acciones";
import { pedir, probar } from "@/lib/comandos";
import { YA_PARA_RETIRAR, clienteDeLaCarga, descuentoDeLaCarga, yaParaRetirar } from "@/lib/consultas";
import { SERVICIO_DETAILING, avisoDetailingLleno } from "@/lib/detailing";
import { useState } from "react";
import { ERROR_HORA_OBLIGATORIA, ERROR_HORA_PASADA, horaPasada, horasRapidas, puedeEstar, ultimaHora } from "@/lib/estimacion";
import { haceCuanto, hora } from "@/lib/formato";
import { nombreLocal, precioCon } from "@/lib/negocio";
import { normalizarPatente } from "@/lib/patente";
import { leerPrecio } from "@/lib/pesos";
import { normalizarTelefono } from "@/lib/telefono";
import type { Cliente, Estado, LocalId } from "@/lib/tipos";
import { toques } from "@/lib/toques";
import type { Hacer } from "./tipos-app";
import { CampoNombre } from "./CampoNombre";
import { CampoPatente } from "./CampoPatente";
import { CampoTelefono } from "./CampoTelefono";
import { CampoHoraSalida, CampoModelo, CampoNota } from "./DatosOpcionalesAuto";
import { ElegirAdicionales, ElegirServicio, TotalTrabajo } from "./ElegirTrabajo";
import type { BorradorAuto } from "./usarBorradorAuto";

/** Los errores de los campos, sin las reglas de lo nuevo (`admitir`). */
function erroresDeCampos(estado: Estado, datos: DatosAuto): ErroresAuto {
  const r = cargarAuto(estado, datos);
  return r.ok ? {} : r.errores;
}

/**
 * Dónde va un rechazo. Sin hora (`ERROR_HORA_OBLIGATORIA`), `admitir` no deja
 * probar el resto: va al campo de hora junto con los demás errores, para
 * corregir todo de una vez. La patente que ya está en Listos va al campo de
 * patente. Otra regla de lo nuevo es un `motivo` aparte, nunca en un campo.
 */
export function erroresDelRechazo(estado: Estado, datos: DatosAuto, errores: ErroresAuto | { lavado: string }): { campos: ErroresAuto; motivo: string | null } {
  if (!("lavado" in errores)) return { campos: errores, motivo: null };
  if (errores.lavado === ERROR_HORA_OBLIGATORIA) return { campos: { ...erroresDeCampos(estado, datos), salida: errores.lavado }, motivo: null };
  if (errores.lavado === YA_PARA_RETIRAR) return { campos: { ...erroresDeCampos(estado, datos), patente: errores.lavado }, motivo: null };
  return { campos: {}, motivo: errores.lavado };
}

/**
 * La patente es de un cliente y el WhatsApp escrito, de este otro (QA total, S2):
 * no se pisa ninguno. Solo acá, nunca en `admitir`: un auto cargado sin internet se perdería.
 */
function otroConEseTelefono(estado: Estado, patente: string, escrito: string): Cliente | undefined {
  const telefono = normalizarTelefono(escrito);
  const cliente = clienteDeLaCarga(estado, patente, escrito);
  if (!telefono || !cliente || cliente.telefono === telefono) return undefined;
  return estado.clientes.find((c) => c.id !== cliente.id && c.telefono === telefono);
}

const COLUMNA = "@container grid min-w-0 content-start gap-5 bajita:gap-3";

/**
 * La carga del auto, dentro de la hoja «Cargar vehículo»: los campos se desplazan y
 * abajo quedan siempre a la vista el total y «Cargar vehículo». `alCargar` corre después
 * de cargar y dice si quedó en la cola de Inicio.
 */
export function FormularioAuto(props: { estado: Estado; hacer: Hacer; local: LocalId; borrador: BorradorAuto; alCargar: (esperando: boolean) => void }) {
  const { estado, hacer, local, borrador: b, alCargar } = props;
  // Los precios y las promos son los del local donde se carga.
  const { catalogo } = estado.locales[local];
  const detailing = b.servicio === SERVICIO_DETAILING;
  // El de lavado queda siempre en la cola (cola-y-carga, S1); el detailing entra si hay cupo (S3).
  const sinLugar = detailing ? avisoDetailingLleno(estado, local) : null;
  // Hora de salida (S4): la hora posible con el tablero de ahora, y las rápidas a partir de ella.
  const desde = puedeEstar(estado, local, b.servicio);
  // Las sugerencias van de 5 en 5 min: 23:59 solo sale del tope de hoy.
  const tope = b.servicio !== null && desde === ultimaHora(estado.ahora);
  const [motivo, setMotivo] = useState<string | null>(null);
  // «Espera en el local» (S6): lo retira a la hora sugerida. El detailing no pide hora: puede quedarse días.
  const esperaEnLocal = b.esperaEnLocal && !detailing;

  const descuento = descuentoDeLaCarga(estado, local, b.patente, b.telefono || b.conocido?.telefono || "");
  const otro = otroConEseTelefono(estado, b.patente, b.telefono);
  const deOtro: ErroresAuto = otro ? { telefono: `Ese WhatsApp ya es de ${otro.nombre ?? otro.telefono}.` } : {};
  /** Se vendió, o lo trae otra persona: el auto pasa a su nombre y la carga sigue (S24). */
  const pasarAlOtro = (cliente: Cliente) => (ev: { timeStamp: number }) => {
    if (!toques.accion(ev.timeStamp)) return;
    b.alPasar(cliente);
    hacer({ tipo: "pasarAuto", datos: { patente: b.patente, clienteId: cliente.id } }, { texto: `${normalizarPatente(b.patente)} ahora es de ${cliente.nombre ?? cliente.telefono}.` });
  };

  const enviar = (evento: React.FormEvent) => {
    evento.preventDefault();
    // El segundo toque del que abrió la hoja (QA total, S3).
    if (!toques.vale(evento.timeStamp)) return;
    const { patente, telefono, servicio, extras, nota, notaVisita, nombre, modelo } = b;
    const salida = esperaEnLocal ? hora(desde) : b.salida;
    // El total escrito a mano (cola-y-carga, S4) va solo si no es el calculado.
    const leido = b.total === undefined ? null : leerPrecio(b.total);
    const errorImporte = leido && !leido.ok ? leido.error : undefined;
    const aMano = leido?.ok && servicio && leido.pesos !== precioCon(catalogo, servicio, extras, descuento?.porcentaje ?? null) ? { importe: leido.pesos } : {};
    const pedido = pedir("cargarAuto", { patente, telefono, servicio, local, extras, nombre, modelo, salida, ...(nota === b.notaGuardada ? {} : { nota }), ...(notaVisita.trim() ? { notaVisita } : {}), ...(esperaEnLocal ? { esperaEnLocal } : {}), ...(detailing ? {} : { colaManual: true }), ...aMano });
    const resultado = probar(estado, pedido);
    // La hora que ya pasó se mira solo acá, no en `admitir` (QA final, S7). El detailing no pide hora.
    const pasada = !detailing && !esperaEnLocal && horaPasada(salida, estado.ahora);
    if (!resultado.ok || pasada || deOtro.telefono || errorImporte) {
      const { campos, motivo } = resultado.ok ? { campos: {}, motivo: null } : erroresDelRechazo(estado, pedido.datos, resultado.errores);
      const errores: ErroresAuto = { ...campos, ...deOtro, ...(pasada ? { salida: ERROR_HORA_PASADA } : {}), ...(errorImporte ? { importe: errorImporte } : {}) };
      b.setErrores(errores);
      setMotivo(motivo);
      if (motivo) return;
      const primero = (["patente", "telefono", "nombre", "modelo", "salida", "servicio", "extras", "importe"] as const).find((c) => errores[c]);
      if (primero === "servicio") document.querySelector<HTMLInputElement>('input[name="servicio"]')?.focus();
      else if (primero === "extras") document.querySelector<HTMLInputElement>('input[name="adicionales"]')?.focus();
      else document.getElementById(`campo-${primero}`)?.focus();
      return;
    }
    const donde = detailing ? `Detailing de ${nombreLocal(estado, local)}` : nombreLocal(estado, local);
    const espera = !detailing ? ": queda en espera." : resultado.esperando ? ". Detailing lleno: queda en espera." : ".";
    setMotivo(null);
    // La hoja se cierra: el segundo toque le caería a la barra de abajo (S3).
    toques.accion(evento.timeStamp);
    hacer(pedido, { texto: `${normalizarPatente(patente)} cargado en ${donde}${espera}` });
    b.vaciar();
    // El detailing que espera lo hace en su pestaña, no en la cola de Inicio.
    alCargar(resultado.esperando && !detailing);
  };

  return (
    <form onSubmit={enviar} noValidate className="flex min-h-0 flex-1 flex-col">
      {/* En la computadora, todo a la vista en dos columnas (cola-y-carga, S3); en el celular, una abajo de la otra. */}
      <div className="barra-con-mouse grid min-h-0 flex-1 content-start gap-5 overflow-y-auto px-7 pb-2 max-lg:px-4 lg:grid-cols-[19.5rem_minmax(0,1fr)] lg:gap-x-8 bajita:gap-y-3">
        <div className={COLUMNA}>
          <div className="grid grid-cols-2 gap-x-3 max-[340px]:grid-cols-1">
            <CampoPatente
              patente={b.patente}
              escribirPatente={b.escribirPatente}
              // Apenas se escribe: si ya está en Listos, no espera a «Cargar vehículo».
              error={b.errores.patente ?? yaParaRetirar(estado, local, b.patente) ?? undefined}
              ayuda={b.conocido && b.ultimo?.listo ? `Vino ${haceCuanto(b.ultimo.listo, estado.ahora)}` : null}
            />
            <CampoTelefono
              telefono={b.telefono}
              setTelefono={b.escribirTelefono}
              error={b.errores.telefono ?? deOtro.telefono}
              pasar={otro ? { a: otro.nombre ?? "ese cliente", hacer: pasarAlOtro(otro) } : null}
              porTelefono={b.porTelefono}
              escribirPatente={b.escribirPatente}
            />
            <CampoNombre nombre={b.nombre} setNombre={b.escribirNombre} guardado={b.guardado} error={b.errores.nombre} />
            <CampoModelo modelo={b.modelo} setModelo={b.setModelo} errorModelo={b.errores.modelo} />
          </div>
          {/* El detailing no pide hora: puede quedarse varios días. */}
          {detailing ? null : (
            <CampoHoraSalida
              sugerida={b.servicio ? desde : null}
              rapidas={horasRapidas(desde)}
              salida={b.salida}
              setSalida={b.setSalida}
              esperaEnLocal={b.esperaEnLocal}
              setEsperaEnLocal={b.setEsperaEnLocal}
              error={b.errores.salida}
              limpiarError={() => b.setErrores((previos) => ({ ...previos, salida: undefined }))}
            />
          )}
          {tope && !detailing ? (
            <p className="text-tinta-suave">Hoy no llega antes de medianoche: la sugerencia queda en {hora(desde)}.</p>
          ) : null}
          <CampoNota visita={{ valor: b.notaVisita, cambiar: b.setNotaVisita }} fija={{ valor: b.nota, cambiar: b.setNota }} fijaTocada={b.nota !== b.notaGuardada} />
        </div>
        <div className={`${COLUMNA} lg:pt-2 bajita:pt-1.5`}>
          <ElegirServicio catalogo={catalogo} servicio={b.servicio} error={b.errores.servicio} onServicio={b.setServicio} />
          <ElegirAdicionales catalogo={catalogo} extras={b.extras} error={b.errores.extras} onExtras={b.setExtras} />
        </div>
      </div>

      <div className="grid gap-y-1.5 px-7 pt-3 pb-5 max-lg:px-4 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <p role="status" className="text-tinta-suave empty:hidden">{sinLugar}</p>
        {motivo ? <p role="alert" className="text-error">{motivo}</p> : null}
        {/* En un celular angosto (320 px), «Cargar» baja abajo del total en vez de salirse de la hoja. */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-0 flex-[1_1_13.5rem]">
            <TotalTrabajo catalogo={catalogo} servicio={b.servicio} extras={b.extras} descuento={descuento} escrito={b.total} setEscrito={b.setTotal} error={b.errores.importe} />
          </div>
          <button type="submit" className="boton boton-principal ml-auto shrink-0 whitespace-nowrap">Cargar vehículo</button>
        </div>
      </div>
    </form>
  );
}
