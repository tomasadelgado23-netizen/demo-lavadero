import { useState, type MouseEvent } from "react";
import { probar, type PedidoDe } from "@/lib/comandos";
import { textoAnular } from "@/lib/acciones/anular";
import { textoCambioHora } from "@/lib/acciones/cambiar-hora";
import { textoCambioServicio } from "@/lib/acciones/cambiar-servicio";
import { SERVICIO_DETAILING } from "@/lib/detailing";
import { ERROR_HORA_OBLIGATORIA, ERROR_HORA_PASADA, horaPasada, horasRapidas, puedeEstar, puedeEstarAdentro } from "@/lib/estimacion";
import { hora, pesos } from "@/lib/formato";
import { adicionalDe, servicioDe } from "@/lib/negocio";
import type { Estado, ExtraId, Lavado, ServicioId } from "@/lib/tipos";
import { toques } from "@/lib/toques";
import type { Hacer } from "./tipos-app";
import { CampoHoraSalida } from "./DatosOpcionalesAuto";

/** «Anular lavado» pide confirmar ahí mismo (no con `window.confirm`, que en algunos navegadores embebidos da «no» sin mostrar nada). */
export function AnularLavado({ lavado, hacer, volver }: { lavado: Lavado; hacer: Hacer; volver: (ev: MouseEvent) => void }) {
  const anular = (ev: MouseEvent) => {
    if (toques.accion(ev.timeStamp)) hacer({ tipo: "anularLavado", datos: { lavadoId: lavado.id } }, { texto: `Lavado de ${lavado.patente} anulado.` });
  };
  return (
    <>
      <p>{textoAnular(lavado.patente)}</p>
      <div className="grid gap-2">
        <button type="button" onClick={anular} className="boton boton-secundario text-error">Anular lavado</button>
        <button type="button" onClick={volver} className="boton boton-quieto">No anular</button>
      </div>
    </>
  );
}

/**
 * Otra hora de retiro para un auto ya cargado, con el mismo campo de la carga. Arranca con la que tiene, también
 * si espera en el local; sacar y volver a poner esa marca trae la sugerida de ahora.
 */
export function CambiarHora({ lavado, estado, hacer, volver }: { lavado: Lavado; estado: Estado; hacer: Hacer; volver: (ev: MouseEvent) => void }) {
  const [deAntes] = useState(lavado.salida === undefined ? "" : hora(lavado.salida));
  const [salida, setSalida] = useState(deAntes);
  const [esperaEnLocal, setEsperaEnLocal] = useState(Boolean(lavado.esperaEnLocal));
  const [tocada, setTocada] = useState(false);
  const [revisar, setRevisar] = useState(false);
  const sugerida = puedeEstarAdentro(estado, lavado);
  const horaDeEspera = tocada || !deAntes ? hora(sugerida) : deAntes;
  const elegida = esperaEnLocal ? horaDeEspera : salida;
  const pedido: PedidoDe<"cambiarHora"> = { tipo: "cambiarHora", datos: { lavadoId: lavado.id, salida: elegida, ...(esperaEnLocal ? { esperaEnLocal } : {}) } };
  const prueba = probar(estado, pedido);
  // `probar` copia el estado; si no cambió nada, los lavados son los mismos.
  const cambio = !prueba.ok || prueba.estado.lavados !== estado.lavados;
  // La hora que ya pasó se mira solo en el formulario (QA final, S7).
  const error = !prueba.ok ? (prueba.errores.salida ?? prueba.errores.lavado) : horaPasada(elegida, estado.ahora) ? ERROR_HORA_PASADA : undefined;

  const guardar = (ev: MouseEvent) => {
    if (!cambio) return;
    if (!prueba.ok || error) return setRevisar(true);
    // La hoja se cierra: el segundo toque le caería a la tarjeta de atrás.
    if (toques.accion(ev.timeStamp)) hacer(pedido, { texto: textoCambioHora(prueba.estado, lavado.id) });
  };

  return (
    <>
      <CampoHoraSalida
        id={`salida-${lavado.id}`}
        sugerida={sugerida}
        rapidas={horasRapidas(sugerida)}
        salida={salida}
        setSalida={setSalida}
        esperaEnLocal={esperaEnLocal}
        setEsperaEnLocal={(espera) => {
          setEsperaEnLocal(espera);
          setTocada(true);
        }}
        horaDeEspera={horaDeEspera}
        error={revisar ? error : undefined}
        limpiarError={() => setRevisar(false)}
      />
      <div className="grid gap-2">
        <button type="button" onClick={guardar} disabled={!cambio} className="boton boton-principal disabled:opacity-60">Guardar hora</button>
        <button type="button" onClick={volver} className="boton boton-quieto">Cancelar</button>
      </div>
    </>
  );
}

const ELEGIR = "min-h-11.5 rounded-[10px] bg-hundido px-3.5 text-left leading-tight hover:bg-hundido-hover aria-pressed:ring-2 aria-pressed:ring-inset aria-pressed:ring-tinta";

/**
 * Otro servicio y adicionales para un auto ya cargado (reunión en Alvear: «lo
 * coloqué en detailing y lo quiero pasar a lavado normal»). Lo que ofrece el
 * local y lo que el auto ya tiene, aunque no se ofrezca más (QA 31/12, S5); el total es el que va a quedar, con el mismo descuento de la carga.
 * De Detailing al lavado pide la hora de retiro, como la carga (prueba
 * profunda, DEF-B2): la sugerida, las rápidas y «Espera en el local».
 */
export function CambiarServicio(props: {
  lavado: Lavado;
  estado: Estado;
  hacer: Hacer;
  /** Al guardar. */
  cerrar: () => void;
  /** «Cancelar»: vuelve al detalle. */
  volver?: (ev: MouseEvent) => void;
}) {
  const { lavado, estado, hacer, cerrar, volver = cerrar } = props;
  const { catalogo } = estado.locales[lavado.local];
  const servicios = catalogo.servicios.filter((s) => s.activo || s.id === lavado.servicio);
  const adicionales = catalogo.extras.filter((x) => x.activo || lavado.extras.includes(x.id));
  const sinOfrecer = [servicioDe(catalogo, lavado.servicio), ...lavado.extras.map((x) => adicionalDe(catalogo, x))].filter((x) => x && !x.activo).map((x) => x?.nombre);
  const [servicio, setServicio] = useState<ServicioId>(lavado.servicio);
  const [elegidos, setExtras] = useState<ExtraId[]>(lavado.extras);
  // Uno recién elegido que otro equipo deja de ofrecer con la hoja abierta ya no se ve: tampoco se guarda.
  const extras = elegidos.filter((x) => adicionales.some((o) => o.id === x));
  const [salida, setSalida] = useState("");
  const [esperaEnLocal, setEsperaEnLocal] = useState(false);
  const [revisarHora, setRevisarHora] = useState(false);
  const aLavado = Boolean(lavado.detailing) && servicio !== SERVICIO_DETAILING;
  const sugerida = puedeEstar(estado, lavado.local, servicio);
  const conHora = aLavado ? { salida: esperaEnLocal ? hora(sugerida) : salida, ...(esperaEnLocal ? { esperaEnLocal } : {}), colaManual: true } : {};
  const pedido: PedidoDe<"cambiarServicio"> = { tipo: "cambiarServicio", datos: { lavadoId: lavado.id, servicio, extras, ...conHora } };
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
    setExtras(extras.includes(id) ? extras.filter((x) => x !== id) : adicionales.map((x) => x.id).filter((x) => x === id || extras.includes(x)));

  const guardar = (ev?: MouseEvent) => {
    if (errorHora && cambio) setRevisarHora(true);
    if (!prueba.ok || !cambio || errorHora) return;
    // La hoja se cierra: el segundo toque le caería a la tarjeta de atrás.
    if (ev && !toques.accion(ev.timeStamp)) return;
    cerrar();
    hacer(pedido, { texto: textoCambioServicio(estado, prueba.estado, lavado.id) });
  };

  return (
    <>
      <div role="group" aria-label="Servicio" className="grid grid-cols-2 gap-1.5">
        {servicios.map((s) => (
          <button key={s.id} type="button" aria-pressed={servicio === s.id} title={s.descripcion} onClick={() => setServicio(s.id)} className={ELEGIR}>{s.nombre}</button>
        ))}
      </div>
      {adicionales.length ? (
        <div role="group" aria-labelledby="cambiar-adicionales">
          <p id="cambiar-adicionales" className="mb-1.5">Adicionales</p>
          <div className="grid grid-cols-2 gap-1.5">
            {adicionales.map((x) => (
              <button key={x.id} type="button" aria-pressed={extras.includes(x.id)} onClick={() => alternar(x.id)} className={ELEGIR}>{x.nombre}</button>
            ))}
          </div>
        </div>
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
        <p className="text-tinta-suave">{`Ya no se ofrece: ${sinOfrecer.join(", ")}. Podés dejarlo; si lo sacás, no se vuelve a poner.`}</p>
      ) : null}
      {error && cambio ? (
        <p className="font-medium text-error">{error}</p>
      ) : (
        <p className="flex items-baseline justify-between gap-2">
          <span className="text-tinta-suave">Total</span>
          <span className="text-[1.625rem] leading-tight font-semibold tabular-nums">{pesos(total ?? lavado.importe)}</span>
        </p>
      )}
      <div className="grid gap-2">
        <button type="button" onClick={guardar} disabled={!cambio || (!prueba.ok && !sinHora)} className="boton boton-principal disabled:opacity-60">
          Guardar cambios
        </button>
        <button type="button" onClick={volver} className="boton boton-quieto">
          Cancelar
        </button>
      </div>
    </>
  );
}
