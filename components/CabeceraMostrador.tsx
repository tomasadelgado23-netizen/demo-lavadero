import { toques } from "@/lib/toques";

/** «Cargar vehículo», o «Seguir con AB 123 CD» si quedó una carga a medias. Con pausa: el segundo toque caería en el botón que carga. */
export function BotonCargar({ aMedias, abrir, ancho = false }: { aMedias: string; abrir: () => void; ancho?: boolean }) {
  return (
    <button type="button" onClick={(ev) => toques.abrir(ev.timeStamp) && abrir()} aria-haspopup="dialog" className={`boton boton-principal whitespace-nowrap ${ancho ? "w-full text-lg" : "ml-auto min-w-36"}`}>
      {aMedias ? `Seguir con ${aMedias}` : "Cargar vehículo"}
    </button>
  );
}

/** En el celular, «Cargar vehículo» pegado al borde de abajo de `main`: el tope negativo es su relleno (py-5), así no asoman tarjetas debajo. */
export const CargarAbajo = (props: { aMedias: string; abrir: () => void }) => (
  <div className="sticky -bottom-5 z-10 -mx-4 mt-auto -mb-5 shrink-0 bg-fondo px-4 py-2.5">
    <BotonCargar {...props} ancho />
  </div>
);
