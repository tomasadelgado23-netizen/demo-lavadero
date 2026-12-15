import type { Catalogo, ExtraId } from "@/lib/tipos";
import { ElegirAdicionales } from "./ElegirTrabajo";
import { Error } from "./ErrorDeCampo";
import { Renglon } from "./Renglon";

/** Nombre (si todavía no lo sabemos), adicionales y nota, plegados para que la carga entre sin bajar. */
export function DatosOpcionalesAuto(props: {
  catalogo: Catalogo;
  pideNombre: boolean;
  nombre: string;
  setNombre: (valor: string) => void;
  extras: ExtraId[];
  setExtras: (extras: ExtraId[]) => void;
  errorExtras?: string;
  nota: string;
  setNota: (valor: string) => void;
  masAbierto: boolean;
  setMasAbierto: (abierto: boolean) => void;
}) {
  const { catalogo, pideNombre, nombre, setNombre, extras, setExtras, errorExtras, nota, setNota, masAbierto, setMasAbierto } = props;
  return (
    <details
      open={masAbierto || extras.length > 0 || nota !== "" || (pideNombre && nombre !== "")}
      onToggle={(e) => setMasAbierto(e.currentTarget.open)}
      className="group border-b border-borde"
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 font-medium [&::-webkit-details-marker]:hidden">
        <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-tinta-suave transition-transform group-open:rotate-90">
          <path d="m9 18 6-6-6-6" />
        </svg>
        {pideNombre ? "Nombre, adicionales y nota" : "Adicionales y nota"}
        <span className="ml-auto truncate font-normal text-tinta-suave">
          {[pideNombre && nombre.trim() ? nombre.trim() : "", extras.length > 0 ? `${extras.length} ${extras.length === 1 ? "adicional" : "adicionales"}` : "", nota ? "con nota" : ""].filter(Boolean).join(" · ") || "Opcional"}
        </span>
      </summary>
      {pideNombre ? (
        <Renglon rotulo="Nombre" detalle="Para saludarlo por su nombre" para="campo-nombre">
          <input
            id="campo-nombre"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej.: Jorge Paz"
            maxLength={60}
            autoComplete="off"
            className="campo"
          />
        </Renglon>
      ) : null}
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
