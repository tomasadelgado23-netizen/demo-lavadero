/**
 * Un renglón por dato, como en Meca: en la computadora el rótulo va a la izquierda
 * y el campo a la derecha; en el celular, el rótulo arriba.
 * Con `para`, el rótulo es el `label` de ese campo. Sin él, el renglón es un grupo
 * de opciones y el rótulo hace de `legend`.
 */
const RENGLON =
  "grid min-w-0 content-start grid-cols-[minmax(0,1fr)] gap-1.5 border-b border-borde py-4 @2xl:grid-cols-[9rem_minmax(0,1fr)] @2xl:gap-6 bajita:py-3";
const ROTULO = "font-medium @2xl:pt-2.5";

export function Renglon(props: {
  rotulo: string;
  detalle?: string;
  para?: string;
  /** Para el grupo: el error que lo acompaña. */
  describe?: string;
  children: React.ReactNode;
}) {
  const { rotulo, detalle, para, describe, children } = props;
  const texto = (
    <>
      {rotulo}
      {detalle ? <span className="block font-normal text-tinta-suave @max-2xl:inline @max-2xl:ml-1">{detalle}</span> : null}
    </>
  );

  if (para) {
    return (
      <div className={RENGLON}>
        <label htmlFor={para} className={ROTULO}>{texto}</label>
        <div className="min-w-0">{children}</div>
      </div>
    );
  }
  // La `legend` no entra en la grilla: la lee el lector de pantalla y se ve el rótulo de al lado.
  return (
    <fieldset aria-describedby={describe} className={RENGLON}>
      <legend className="sr-only">{rotulo}</legend>
      <span aria-hidden className={ROTULO}>{texto}</span>
      <div className="min-w-0">{children}</div>
    </fieldset>
  );
}
