import { hora } from "@/lib/formato";
import { MAX_MODELO } from "@/lib/salida";
import type { Catalogo, ExtraId } from "@/lib/tipos";
import { ElegirAdicionales } from "./ElegirTrabajo";
import { Error } from "./ErrorDeCampo";
import { Renglon } from "./Renglon";
import { IconoEspera } from "./Semaforo";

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
  return (
    <details
      open={masAbierto || extras.length > 0 || nota !== ""}
      onToggle={(e) => setMasAbierto(e.currentTarget.open)}
      className="group border-b border-borde"
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 font-medium [&::-webkit-details-marker]:hidden">
        <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-tinta-suave transition-transform group-open:rotate-90">
          <path d="m9 18 6-6-6-6" />
        </svg>
        Adicionales y nota
        <span className="ml-auto truncate font-normal text-tinta-suave">
          {[extras.length > 0 ? `${extras.length} ${extras.length === 1 ? "adicional" : "adicionales"}` : "", nota ? "con nota" : ""].filter(Boolean).join(" · ") || "Opcional"}
        </span>
      </summary>
      <ElegirAdicionales catalogo={catalogo} extras={extras} onExtras={setExtras} />
      <Error id="error-extras" texto={errorExtras} />
      <Renglon rotulo="Nota" detalle="Queda en la ficha" para="campo-nota">
        <input
          id="campo-nota"
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          placeholder="Ej.: sin siliconas, no tocar el baúl"
          maxLength={80}
          autoComplete="off"
          className="campo"
        />
      </Renglon>
    </details>
  );
}

/** El modelo («Mobi», «Gol»), opcional (reunión 16/12, S6): el equipo reconoce los autos así. */
export function CampoModelo(props: { modelo: string; setModelo: (valor: string) => void; errorModelo?: string }) {
  const { modelo, setModelo, errorModelo } = props;
  return (
    <div className="grid @sm:grid-cols-2 @sm:gap-x-4">
      <Renglon rotulo="Modelo" detalle="Opcional" para="campo-modelo">
        <input
          id="campo-modelo"
          value={modelo}
          onChange={(e) => setModelo(e.target.value)}
          placeholder="Ej.: Mobi, Gol, Corolla"
          maxLength={MAX_MODELO}
          autoComplete="off"
          aria-invalid={Boolean(errorModelo)}
          aria-describedby="error-modelo"
          className="campo"
        />
        <Error id="error-modelo" texto={errorModelo} />
      </Renglon>
    </div>
  );
}

const RAPIDA = "boton min-h-12 px-3.5 font-mono tabular-nums bg-hundido shadow-[inset_0_0_0_1px_var(--borde-fuerte)] hover:bg-hundido-hover aria-pressed:bg-tinta aria-pressed:text-lateral aria-pressed:shadow-none";

/**
 * «¿A qué hora lo retira?» (hora de salida, S4 y S6), abajo de Servicio y
 * obligatoria: la hora posible con el tablero de ahora («Puede estar 17:40 ·
 * Usar»), horas rápidas y «Espera en el local», que deja la hora sugerida.
 * `sugerida`: `puedeEstar` del servicio elegido; `null` sin servicio. Elegir
 * una hora o «Espera en el local» saca el error (`limpiarError`). `id`: para los
 * ids de los campos, si hay más de uno en la pantalla (por defecto «salida»).
 */
export function CampoHoraSalida(props: {
  sugerida: number | null;
  rapidas: { valor: number; texto: string }[];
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
    <fieldset
      aria-describedby={`sugerencia-${id} error-${id}`}
      className={`mt-3 mb-1 min-w-0 rounded-xl bg-fondo p-3 ${error ? "shadow-[inset_0_0_0_1px_var(--error)]" : "shadow-[inset_0_0_0_1px_var(--borde-fuerte)]"}`}
    >
      {/* El fieldset no es grid: en WebKit, un legend flotante dentro de un grid queda sobre el borde de arriba. */}
      <legend className="float-left mb-3 flex w-full items-baseline gap-2 font-semibold">
        ¿A qué hora lo retira? <span className="text-xs font-normal text-tinta-tenue">obligatorio</span>
      </legend>
      <div className="clear-both grid gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={`campo-${id}`} className="sr-only">Lo retira a las</label>
          <input
            id={`campo-${id}`}
            type="time"
            value={esperaEnLocal && sugerida !== null ? hora(sugerida) : salida}
            onChange={(e) => elegir(e.target.value)}
            disabled={esperaEnLocal}
            aria-invalid={Boolean(error)}
            className="campo w-32! min-h-12 font-mono tabular-nums disabled:opacity-50"
          />
          <div role="group" aria-label="Horas rápidas" className="flex flex-wrap gap-1.5">
            {rapidas.map((h) => (
              <button
                key={h.valor}
                type="button"
                onClick={() => elegir(hora(h.valor))}
                aria-pressed={!esperaEnLocal && salida === hora(h.valor)}
                aria-label={h.texto === hora(h.valor) ? undefined : `${h.texto}, ${hora(h.valor)}`}
                title={h.texto === hora(h.valor) ? undefined : hora(h.valor)}
                className={RAPIDA}
              >
                {h.texto}
              </button>
            ))}
          </div>
        </div>
        {sugerida === null ? (
          <p id={`sugerencia-${id}`} className="text-sm text-tinta-suave">Elegí un servicio para ver a qué hora puede estar.</p>
        ) : (
          <p id={`sugerencia-${id}`} className="flex items-center gap-2 text-sm text-tinta-suave">
            Puede estar <b className="font-mono font-semibold text-tinta tabular-nums">{hora(sugerida)}</b>
            <button type="button" onClick={() => elegir(hora(sugerida))} className="inline-flex min-h-8 items-center px-1 underline decoration-borde-fuerte underline-offset-3 hover:text-tinta">
              Usar
            </button>
          </p>
        )}
        <button
          type="button"
          onClick={esperar}
          aria-pressed={esperaEnLocal}
          className="flex min-h-12 w-full items-center gap-2.5 rounded-[10px] px-3 text-left shadow-[inset_0_0_0_1px_var(--borde-fuerte)] hover:bg-hundido aria-pressed:bg-hundido aria-pressed:shadow-[inset_0_0_0_2px_var(--tinta)]"
        >
          <IconoEspera />
          <span className="font-medium">Espera en el local</span>
          <span aria-hidden className={`ml-auto grid size-5 place-items-center rounded-md text-sm ${esperaEnLocal ? "bg-tinta text-lateral" : "shadow-[inset_0_0_0_1.5px_var(--borde-fuerte)] text-transparent"}`}>
            ✓
          </span>
        </button>
        <Error id={`error-${id}`} texto={error} />
      </div>
    </fieldset>
  );
}
