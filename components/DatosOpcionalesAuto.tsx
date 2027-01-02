import { useState } from "react";
import { hora } from "@/lib/formato";
import { MAX_MODELO } from "@/lib/salida";
import { Error } from "./ErrorDeCampo";
import { Renglon } from "./Renglon";

type Nota = { valor: string; cambiar: (valor: string) => void };

/**
 * La nota de esta visita («no tocar el baúl»), siempre a la vista (cola-y-carga, S3). La
 * fija del cliente («sin siliconas») se lee debajo si tiene, y se abre desde el rótulo:
 * otro campo más no entraría sin bajar en la notebook del local.
 */
export function CampoNota({ visita, fija, fijaTocada }: { visita: Nota; fija: Nota; fijaTocada: boolean }) {
  const [abierta, setAbierta] = useState(false);
  const conCampo = abierta || fijaTocada;
  return (
    <div className="min-w-0 py-2 bajita:py-1.5">
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <label htmlFor="campo-nota">Nota de esta visita</label>
        {conCampo ? null : (
          <button type="button" onClick={() => setAbierta(true)} className="-my-2.5 min-h-11 text-tinta-suave hover:text-tinta">
            {fija.valor ? "Cambiar la fija" : "Agregar nota fija"}
          </button>
        )}
      </div>
      <input id="campo-nota" value={visita.valor} onChange={(e) => visita.cambiar(e.target.value)} maxLength={80} autoComplete="off" className="campo" />
      {conCampo ? (
        <div className="mt-3">
          <label htmlFor="campo-nota-fija" className="mb-1.5 block">Nota fija, para todas sus visitas</label>
          <input
            id="campo-nota-fija"
            value={fija.valor}
            onChange={(e) => {
              // Si vuelve a quedar como estaba, no se cierra mientras se escribe.
              setAbierta(true);
              fija.cambiar(e.target.value);
            }}
            maxLength={80}
            autoComplete="off"
            autoFocus={abierta}
            className="campo"
          />
        </div>
      ) : fija.valor ? (
        <p className="mt-1 text-sm wrap-anywhere text-ambar-texto">Siempre: {fija.valor}</p>
      ) : null}
    </div>
  );
}

/** El modelo («Mobi», «Gol»), opcional (reunión 16/12, S6): el equipo reconoce los autos así. */
export function CampoModelo(props: { modelo: string; setModelo: (valor: string) => void; errorModelo?: string }) {
  const { modelo, setModelo, errorModelo } = props;
  return (
    <Renglon rotulo="Modelo (opcional)" para="campo-modelo">
      <input
        id="campo-modelo"
        value={modelo}
        onChange={(e) => setModelo(e.target.value)}
        maxLength={MAX_MODELO}
        autoComplete="off"
        aria-invalid={Boolean(errorModelo)}
        aria-describedby="error-modelo"
        className="campo"
      />
      <Error id="error-modelo" texto={errorModelo} />
    </Renglon>
  );
}

const RAPIDA = "boton min-h-11.5 bg-hundido px-2 tabular-nums hover:bg-hundido-hover aria-pressed:ring-2 aria-pressed:ring-inset aria-pressed:ring-tinta bajita:min-h-11";

/**
 * «Hora de retiro» (hora de salida, S4 y S6), obligatoria:
 * la hora posible con el tablero de ahora («Puede estar 17:40», un toque la
 * pone), dos horas rápidas y «Espera en el local», que deja la hora sugerida.
 * `sugerida`: `puedeEstar` del servicio elegido; `null` sin servicio. Elegir
 * una hora o «Espera en el local» saca el error (`limpiarError`). `horaDeEspera`:
 * la que va con «Espera en el local», si no es la sugerida. `id`: para los
 * ids de los campos, si hay más de uno en la pantalla (por defecto «salida»).
 */
export function CampoHoraSalida(props: {
  sugerida: number | null;
  rapidas: number[];
  salida: string;
  setSalida: (valor: string) => void;
  esperaEnLocal: boolean;
  horaDeEspera?: string;
  setEsperaEnLocal: (espera: boolean) => void;
  error?: string;
  limpiarError?: () => void;
  id?: string;
}) {
  const { sugerida, rapidas, salida, setSalida, esperaEnLocal, setEsperaEnLocal, error, limpiarError, id = "salida" } = props;
  const horaDeEspera = props.horaDeEspera ?? (sugerida === null ? salida : hora(sugerida));
  const limpiar = () => {
    if (error) limpiarError?.();
  };
  const elegir = (valor: string) => {
    setEsperaEnLocal(false);
    setSalida(valor);
    limpiar();
  };
  const esperar = () => {
    setEsperaEnLocal(!esperaEnLocal);
    limpiar();
  };
  return (
    // Un grupo y no un `fieldset`: en Chrome, lo que va al lado de la `legend` queda debajo de ella.
    <div role="group" aria-labelledby={`rotulo-${id}`} aria-describedby={`error-${id}`} className="min-w-0">
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <span id={`rotulo-${id}`}>Hora de retiro</span>
        {/* El alto lo da el rótulo: aparece al elegir el servicio sin correr los campos. */}
        {sugerida === null ? null : (
          <button type="button" onClick={() => elegir(hora(sugerida))} className="-my-2.5 min-h-11 text-tinta-suave tabular-nums hover:text-tinta">
            Puede estar {hora(sugerida)}
          </button>
        )}
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        <input
          id={`campo-${id}`}
          type="time"
          aria-label="Hora de retiro"
          value={esperaEnLocal ? horaDeEspera : salida}
          onChange={(e) => elegir(e.target.value)}
          disabled={esperaEnLocal}
          aria-invalid={Boolean(error)}
          className="campo min-h-11.5 px-2.5 tabular-nums disabled:opacity-50 bajita:min-h-11"
        />
        {rapidas.map((h) => (
          <button key={h} type="button" onClick={() => elegir(hora(h))} aria-pressed={!esperaEnLocal && salida === hora(h)} className={RAPIDA}>
            {hora(h)}
          </button>
        ))}
        <button type="button" onClick={esperar} aria-pressed={esperaEnLocal} className={`${RAPIDA} col-span-full`}>
          Espera en el local
        </button>
      </div>
      <Error id={`error-${id}`} texto={error} />
    </div>
  );
}
