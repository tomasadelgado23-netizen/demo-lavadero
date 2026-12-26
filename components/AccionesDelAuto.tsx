import { useState } from "react";
import { probar, type PedidoDe } from "@/lib/comandos";
import { etapaAnterior, textoAnular } from "@/lib/acciones/anular";
import { textoCambioServicio } from "@/lib/acciones/cambiar-servicio";
import { SERVICIO_DETAILING } from "@/lib/detailing";
import { ERROR_HORA_OBLIGATORIA, ERROR_HORA_PASADA, horaPasada, horasRapidas, puedeEstar } from "@/lib/estimacion";
import { hora, pesos } from "@/lib/formato";
import { adicionalDe, adicionalesOfrecidos, serviciosOfrecidos } from "@/lib/negocio";
import type { Estado, ExtraId, Lavado, ServicioId } from "@/lib/tipos";
import type { Hacer } from "./tipos-app";
import { CampoHoraSalida } from "./DatosOpcionalesAuto";

const ACCION = "boton min-h-10 px-3 text-sm whitespace-nowrap";

/**
 * «⋯» en la tarjeta de un auto (QA 23/12, S2): volver a la etapa anterior,
 * cambiar el servicio (reunión en Alvear) y anular el lavado cargado por error. Anular pide confirmar acá mismo (no con
 * `window.confirm`, que en algunos navegadores embebidos da «no» sin mostrar
 * nada). Con la etapa anterior llena, el botón dice cuál y no se toca.
 */
export function AccionesDelAuto({ lavado, estado, hacer }: { lavado: Lavado; estado: Estado; hacer: Hacer }) {
  const [modo, setModo] = useState<"cerrado" | "abierto" | "anular" | "servicio">("cerrado");
  const destino = etapaAnterior(lavado);
  const volver: PedidoDe<"volverEtapa"> = { tipo: "volverEtapa", datos: { lavadoId: lavado.id } };
  const prueba = destino ? probar(estado, volver) : null;
  const noVuelve = prueba && !prueba.ok ? (prueba.errores.lavado ?? null) : null;

  const alVolver = () => {
    setModo("cerrado");
    hacer(volver, { texto: `${lavado.patente} volvió a ${destino}.` });
  };
  const alAnular = () => {
    setModo("cerrado");
    hacer({ tipo: "anularLavado", datos: { lavadoId: lavado.id } }, { texto: `Lavado de ${lavado.patente} anulado.` });
  };

  if (modo === "cerrado") {
    return (
      <button
        type="button"
        onClick={() => setModo("abierto")}
        aria-expanded={false}
        aria-label={`Más acciones, ${lavado.patente}`}
        className="min-h-8 justify-self-end rounded-[7px] px-2 text-sm text-tinta-suave hover:bg-hundido hover:text-tinta"
      >
        ⋯ Corregir
      </button>
    );
  }

  if (modo === "servicio") return <CambiarServicio lavado={lavado} estado={estado} hacer={hacer} cerrar={() => setModo("cerrado")} />;

  if (modo === "anular") {
    return (
      <div role="group" aria-label={`Anular ${lavado.patente}`} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[10px] bg-hundido px-3 py-2.5">
        <p className="flex-[1_1_100%] text-sm font-medium">{textoAnular(lavado.patente)}</p>
        <button type="button" onClick={alAnular} className={`${ACCION} boton-secundario text-error`}>
          Sí, anular
        </button>
        <button type="button" autoFocus onClick={() => setModo("cerrado")} className={`${ACCION} text-tinta-suave shadow-[inset_0_0_0_1px_var(--borde)] hover:bg-hundido`}>
          No
        </button>
      </div>
    );
  }

  return (
    <div role="group" aria-label={`Corregir ${lavado.patente}`} className="flex flex-wrap items-center gap-2 rounded-[10px] bg-hundido px-3 py-2.5">
      {destino ? (
        <button
          type="button"
          onClick={alVolver}
          disabled={noVuelve !== null}
          title={noVuelve ?? undefined}
          className={`${ACCION} boton-secundario disabled:opacity-60`}
        >
          {noVuelve ?? `Volver a ${destino}`}
        </button>
      ) : null}
      {lavado.cobro ? null : (
        <button type="button" onClick={() => setModo("servicio")} className={`${ACCION} boton-secundario`}>
          Cambiar servicio
        </button>
      )}
      <button type="button" onClick={() => setModo("anular")} className={`${ACCION} boton-secundario`}>
        Anular
      </button>
      <button
        type="button"
        onClick={() => setModo("cerrado")}
        aria-expanded
        className={`${ACCION} ml-auto text-tinta-suave shadow-[inset_0_0_0_1px_var(--borde)] hover:bg-hundido`}
      >
        Cerrar
      </button>
    </div>
  );
}

const ELEGIR = "min-h-10 rounded-[8px] bg-superficie px-2.5 text-sm leading-tight ring-1 ring-inset ring-borde-fuerte hover:bg-hundido aria-pressed:font-medium aria-pressed:ring-2 aria-pressed:ring-tinta";

/**
 * Otro servicio y adicionales para un auto ya cargado (reunión en Alvear: «lo
 * coloqué en detailing y lo quiero pasar a lavado normal»). Solo lo que ofrece
 * el local; el total es el que va a quedar, con el mismo descuento de la carga.
 * Botones con `aria-pressed` y no radios: puede haber varias tarjetas abiertas.
 * De Detailing al lavado pide la hora de retiro, como la carga (prueba
 * profunda, DEF-B2): la sugerida, las rápidas y «Espera en el local».
 */
export function CambiarServicio({ lavado, estado, hacer, cerrar }: { lavado: Lavado; estado: Estado; hacer: Hacer; cerrar: () => void }) {
  const { catalogo } = estado.locales[lavado.local];
  const ofrecidos = adicionalesOfrecidos(catalogo);
  // Arranca con los adicionales del auto que todavía se ofrecen: uno que ya no, trabaría Guardar. Se avisa y se saca al guardar.
  const sinOfrecer = lavado.extras.filter((x) => !ofrecidos.some((o) => o.id === x));
  const [servicio, setServicio] = useState<ServicioId>(lavado.servicio);
  const [extras, setExtras] = useState<ExtraId[]>(() => lavado.extras.filter((x) => !sinOfrecer.includes(x)));
  // Si otro equipo deja de ofrecer un adicional con la tarjeta abierta, se saca al guardar (como dice el aviso).
  const extrasOfrecidos = extras.filter((x) => ofrecidos.some((o) => o.id === x));
  const [salida, setSalida] = useState("");
  const [esperaEnLocal, setEsperaEnLocal] = useState(false);
  const [revisarHora, setRevisarHora] = useState(false);
  const aLavado = Boolean(lavado.detailing) && servicio !== SERVICIO_DETAILING;
  const sugerida = puedeEstar(estado, lavado.local, servicio);
  const conHora = aLavado ? { salida: esperaEnLocal ? hora(sugerida) : salida, ...(esperaEnLocal ? { esperaEnLocal } : {}) } : {};
  const pedido: PedidoDe<"cambiarServicio"> = { tipo: "cambiarServicio", datos: { lavadoId: lavado.id, servicio, extras: extrasOfrecidos, ...conHora } };
  const prueba = probar(estado, pedido);
  // Sin hora todavía: el total se ve igual (con la sugerida) y la hora se pide al guardar.
  const sinHora = !prueba.ok && prueba.errores.lavado === ERROR_HORA_OBLIGATORIA;
  // La hora que ya pasó se mira solo en el formulario (QA final, S7).
  const errorHora = sinHora ? ERROR_HORA_OBLIGATORIA : aLavado && !esperaEnLocal && horaPasada(salida, estado.ahora) ? ERROR_HORA_PASADA : undefined;
  const conSugerida = sinHora ? probar(estado, { ...pedido, datos: { ...pedido.datos, salida: hora(sugerida) } }) : prueba;
  const cambio = servicio !== lavado.servicio || extras.length !== lavado.extras.length || extras.some((x) => !lavado.extras.includes(x));
  const error = conSugerida.ok ? null : (Object.values(conSugerida.errores).find(Boolean) ?? null);
  const total = conSugerida.ok ? conSugerida.estado.lavados.find((l) => l.id === lavado.id)?.importe : undefined;
  const alternar = (id: ExtraId) =>
    setExtras(extras.includes(id) ? extras.filter((x) => x !== id) : ofrecidos.map((x) => x.id).filter((x) => x === id || extras.includes(x)));

  const guardar = () => {
    if (errorHora && cambio) setRevisarHora(true);
    if (!prueba.ok || !cambio || errorHora) return;
    cerrar();
    hacer(pedido, { texto: textoCambioServicio(estado, prueba.estado, lavado.id) });
  };

  return (
    <div role="group" aria-label={`Cambiar servicio, ${lavado.patente}`} className="grid gap-2.5 rounded-[10px] bg-hundido px-3 py-2.5">
      <p className="text-sm font-medium">Servicio</p>
      <div className="flex flex-wrap gap-1.5">
        {serviciosOfrecidos(catalogo).map((s) => (
          <button key={s.id} type="button" aria-pressed={servicio === s.id} onClick={() => setServicio(s.id)} className={ELEGIR}>{s.nombre}</button>
        ))}
      </div>
      {ofrecidos.length ? (
        <>
          <p className="text-sm font-medium">Adicionales</p>
          <div className="flex flex-wrap gap-1.5">
            {ofrecidos.map((x) => (
              <button key={x.id} type="button" aria-pressed={extras.includes(x.id)} onClick={() => alternar(x.id)} className={ELEGIR}>{x.nombre}</button>
            ))}
          </div>
        </>
      ) : null}
      {aLavado ? (
        <CampoHoraSalida
          id={`salida-${lavado.id}`}
          sugerida={sugerida}
          rapidas={horasRapidas(sugerida)}
          salida={salida}
          setSalida={setSalida}
          esperaEnLocal={esperaEnLocal}
          setEsperaEnLocal={setEsperaEnLocal}
          error={revisarHora ? errorHora : undefined}
          limpiarError={() => setRevisarHora(false)}
        />
      ) : null}
      {sinOfrecer.length ? (
        <p className="text-sm text-tinta-suave">Ya no se ofrece: {sinOfrecer.map((x) => adicionalDe(catalogo, x)?.nombre ?? x).join(", ")}. Se saca al guardar.</p>
      ) : null}
      {error && cambio ? (
        <p className="text-sm font-medium text-error">{error}</p>
      ) : (
        <p className="flex items-baseline gap-2 text-sm">
          <span className="text-tinta-suave">Total</span>
          <span className="font-mono font-medium tabular-nums">{pesos(total ?? lavado.importe)}</span>
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={guardar} disabled={!cambio || (!prueba.ok && !sinHora)} className={`${ACCION} boton-secundario disabled:opacity-60`}>
          Guardar
        </button>
        <button type="button" onClick={cerrar} className={`${ACCION} ml-auto text-tinta-suave shadow-[inset_0_0_0_1px_var(--borde)] hover:bg-hundido`}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
