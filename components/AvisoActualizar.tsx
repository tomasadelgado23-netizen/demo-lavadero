/** Hay una versión nueva y no hubo un buen momento para recargarse sola: un renglón arriba, como los de la conexión. */
export function AvisoActualizar({ boton, aviso, actualizar }: { boton: boolean; aviso: string | null; actualizar: () => void }) {
  if (!boton) return null;
  return (
    <div className="flex shrink-0 items-center justify-end gap-3 bg-lateral px-4 py-1 text-sm lg:px-6">
      <p role="status" className="min-w-0 text-tinta-suave">{aviso}</p>
      <button type="button" onClick={actualizar} title="Hay una versión nueva" className="boton boton-secundario min-h-11 shrink-0 px-3 lg:min-h-9">
        Actualizar
      </button>
    </div>
  );
}
