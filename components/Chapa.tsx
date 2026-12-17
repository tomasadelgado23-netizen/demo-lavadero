import { analizarPatente } from "@/lib/patente";

/** La patente como se ve en el auto: blanca Mercosur o negra de las viejas. */
/** `chica`: en el celular, más angosta, para que entre en una fila con el monto y el servicio (S5). */
/** `mini`: una fila de «Movimientos de hoy» en Caja (S23). */
export function Chapa(props: { patente: string; grande?: boolean; chica?: boolean; mini?: boolean }) {
  const { patente, grande = false, chica = false, mini = false } = props;
  const vieja = analizarPatente(patente).formato === "auto_viejo";
  const texto = patente.match(/[A-Z]+|\d+/g)?.join(" ") ?? patente;
  return (
    <span
      className={`inline-flex shrink-0 flex-col overflow-hidden rounded-[5px] border text-center font-cartel font-bold leading-none whitespace-nowrap ${
        vieja ? "border-white/30 bg-chapa-negra text-chapa" : "border-black/30 bg-chapa text-chapa-negra"
      } ${grande ? "min-w-36 text-3xl" : mini ? "min-w-22 text-[0.9375rem]" : chica ? "min-w-27 text-[1.375rem] max-sm:min-w-21 max-sm:text-base" : "min-w-27 text-[1.375rem]"}`}
    >
      <span aria-hidden className={vieja ? "h-1" : `${mini ? "h-1" : "h-1.5"} bg-chapa-banda`} />
      <span className={`max-w-44 truncate tracking-wide ${mini ? "px-1 pt-0.5 pb-1" : "px-2 pt-1 pb-1.5"}`}>{texto}</span>
    </span>
  );
}

/** La patente y, al lado, el modelo («Mobi»): el equipo reconoce los autos así (reunión 16/12, S6). */
export function ChapaYModelo({ patente, modelo }: { patente: string; modelo?: string }) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      <Chapa patente={patente} />
      {/* En una columna angosta baja abajo de la patente en vez de quedar en «T…». */}
      {modelo ? <span className="min-w-0 truncate font-medium">{modelo}</span> : null}
    </span>
  );
}
