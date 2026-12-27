import { hora } from "@/lib/formato";
import { MAX_MODELO } from "@/lib/salida";
import type { Catalogo, ExtraId } from "@/lib/tipos";
import { ElegirAdicionales } from "./ElegirTrabajo";
import { Error } from "./ErrorDeCampo";
import { Renglon } from "./Renglon";

/** Adicionales y nota, plegados para que la carga entre sin bajar. El nombre va arriba, con la patente (S1). */
export function DatosOpcionalesAuto(props: {
  catalogo: Catalogo;
  extras: ExtraId[];
  setExtras: (extras: ExtraId[]) => void;
  errorExtras?: string;
  nota: string;
  setNota: (valor: string) => void;
  masAbierto: boolean;
  setMasAbierto: (abierto: boolean) => void;
}) {
  const { catalogo, extras, setExtras, errorExtras, nota, setNota, masAbierto, setMasAbierto } = props;
  // Lo que ya trae algo está a la vista; escribir lo deja abierto aunque se borre.
  if (!(masAbierto || extras.length > 0 || nota !== "" || errorExtras)) {
    return (
      <button type="button" onClick={() => setMasAbierto(true)} className="boton boton-quieto -ml-4.5 min-h-11">
        Agregar adicional o nota
      </button>
    );
  }
  return (
    <div className="grid gap-1.5">
      <ElegirAdicionales
        catalogo={catalogo}
        extras={extras}
        onExtras={(x) => {
          setMasAbierto(true);
          setExtras(x);
        }}
      />
      <Error id="error-extras" texto={errorExtras} />
      <Renglon rotulo="Nota" para="campo-nota">
        <input
          id="campo-nota"
          value={nota}
          title="Queda en la ficha del cliente"
          onChange={(e) => {
            setMasAbierto(true);
            setNota(e.target.value);
          }}
          maxLength={80}
          autoComplete="off"
          className="campo"
        />
      </Renglon>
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
 * «Hora de retiro» (hora de salida, S4 y S6), abajo de Servicio y obligatoria:
 * la hora posible con el tablero de ahora («Puede estar 17:40», un toque la
 * pone), dos horas rápidas y «Espera en el local», que deja la hora sugerida.
 * `sugerida`: `puedeEstar` del servicio elegido; `null` sin servicio. Elegir
 * una hora o «Espera en el local» saca el error (`limpiarError`). `id`: para los
 * ids de los campos, si hay más de uno en la pantalla (por defecto «salida»).
 */
export function CampoHoraSalida(props: {
  sugerida: number | null;
  rapidas: number[];
  salida: string;
  setSalida: (valor: string) => void;
  esperaEnLocal: boolean;
  setEsperaEnLocal: (espera: boolean) => void;
  error?: string;
  limpiarError?: () => void;
  id?: string;
}) {
  const { sugerida, rapidas, salida, setSalida, esperaEnLocal, setEsperaEnLocal, error, limpiarError, id = "salida" } = props;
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
    <fieldset aria-describedby={`error-${id}`} className="relative min-w-0">
      <legend className="mb-1.5">Hora de retiro</legend>
      {/* A la altura del rótulo: aparece al elegir el servicio sin correr los campos. */}
      {sugerida === null ? null : (
        <button type="button" onClick={() => elegir(hora(sugerida))} className="absolute -top-2.5 right-0 min-h-11 text-tinta-suave tabular-nums hover:text-tinta">
          Puede estar {hora(sugerida)}
        </button>
      )}
      <div className="grid grid-cols-3 gap-1.5">
        <input
          id={`campo-${id}`}
          type="time"
          aria-label="Hora de retiro"
          value={esperaEnLocal && sugerida !== null ? hora(sugerida) : salida}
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
    </fieldset>
  );
}
