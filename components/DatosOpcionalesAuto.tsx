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

/**
 * El modelo («Mobi», «Gol») y la hora a la que lo retira, los dos opcionales
 * (reunión 16/12, S5 y S6). Con hora, entra antes si tiene que esperar.
 */
export function CamposModeloYSalida(props: {
  modelo: string;
  setModelo: (valor: string) => void;
  salida: string;
  setSalida: (valor: string) => void;
  errorModelo?: string;
  errorSalida?: string;
}) {
  const { modelo, setModelo, salida, setSalida, errorModelo, errorSalida } = props;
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
      <Renglon rotulo="Lo retira a las" detalle="Opcional" para="campo-salida">
        <input
          id="campo-salida"
          type="time"
          value={salida}
          onChange={(e) => setSalida(e.target.value)}
          aria-invalid={Boolean(errorSalida)}
          aria-describedby="ayuda-salida error-salida"
          className="campo font-mono tabular-nums"
        />
        <p id="ayuda-salida" className="mt-1.5 text-sm text-tinta-suave">Si hay que esperar, entra primero el que se lo lleva antes.</p>
        <Error id="error-salida" texto={errorSalida} />
      </Renglon>
    </div>
  );
}
