import { Error } from "./ErrorDeCampo";
import { Renglon } from "./Renglon";

/**
 * El nombre del cliente, dato principal de la carga (S1). Si ya lo tenemos, viene
 * escrito (`guardado`); cambiarlo lo corrige en su ficha, y vaciarlo lo deja como estaba.
 */
export function CampoNombre(props: { nombre: string; setNombre: (valor: string) => void; guardado: string; error?: string }) {
  const { nombre, setNombre, guardado, error } = props;
  const escrito = nombre.trim().replace(/\s+/g, " ");
  const ayuda = !guardado || escrito === guardado
    ? null
    : escrito
      ? `Queda cambiado en su ficha; antes era «${guardado}».`
      : `Vacío, sigue como «${guardado}».`;
  return (
    <Renglon rotulo="Nombre" detalle="obligatorio" para="campo-nombre">
      <input
        id="campo-nombre"
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        placeholder="Ej.: Jorge Paz"
        maxLength={60}
        autoComplete="off"
        aria-invalid={Boolean(error)}
        aria-describedby="ayuda-nombre error-nombre"
        className="campo @2xl:max-w-xs"
      />
      <p id="ayuda-nombre" aria-live="polite" className="mt-1.5 text-tinta-suave empty:hidden">{ayuda}</p>
      <Error id="error-nombre" texto={error} />
    </Renglon>
  );
}
