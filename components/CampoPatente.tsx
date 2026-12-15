import { Error } from "./ErrorDeCampo";
import { Renglon } from "./Renglon";

/** La patente, en letras de chapa. `ayuda` dice si el auto ya vino. */
export function CampoPatente(props: { patente: string; escribirPatente: (valor: string) => void; ayuda: string | null; error?: string }) {
  const { patente, escribirPatente, ayuda, error } = props;
  return (
    <Renglon rotulo="Patente" para="campo-patente">
      <input
        id="campo-patente"
        value={patente}
        onChange={(e) => escribirPatente(e.target.value)}
        placeholder="AA 000 AA"
        maxLength={12}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        aria-invalid={Boolean(error)}
        aria-describedby="ayuda-patente error-patente"
        className="campo font-cartel text-2xl! font-bold tracking-wide placeholder:text-lg placeholder:font-normal placeholder:tracking-normal @2xl:max-w-xs"
      />
      <p id="ayuda-patente" className="mt-1.5 text-tinta-suave empty:hidden">{ayuda}</p>
      <Error id="error-patente" texto={error} />
    </Renglon>
  );
}
