import { analizarPatente } from "@/lib/patente";

/** La patente como se ve en el auto: blanca Mercosur o negra de las viejas. */
export function Chapa({ patente, grande = false }: { patente: string; grande?: boolean }) {
  const vieja = analizarPatente(patente).formato === "auto_viejo";
  const texto = patente.match(/[A-Z]+|\d+/g)?.join(" ") ?? patente;
  return (
    <span
      className={`inline-flex shrink-0 flex-col overflow-hidden rounded-[5px] border text-center font-cartel font-bold leading-none whitespace-nowrap ${
        vieja ? "border-chapa-negra bg-chapa-negra text-chapa" : "border-tinta bg-chapa text-chapa-negra"
      } ${grande ? "min-w-36 text-3xl" : "min-w-27 text-[1.375rem]"}`}
    >
      <span aria-hidden className={vieja ? "h-1" : "h-1.5 bg-chapa-banda"} />
      <span className="max-w-44 truncate px-2 pt-1 pb-1.5 tracking-wide">{texto}</span>
    </span>
  );
}
