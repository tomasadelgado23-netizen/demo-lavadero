import { useState } from "react";
import type { Pedido } from "@/lib/comandos";
import { autoListo } from "@/lib/mensajes";
import { AVISO_LISTO_ORIGINAL, nombreLocal, precioCon, serviciosOfrecidos } from "@/lib/negocio";
import type { Cliente, Estado, Lavado, LocalId } from "@/lib/tipos";
import { Burbuja } from "./Burbuja";
import { FilaAjuste } from "./FilaAjuste";

/** Prueba el pedido contra el estado de ahora; si está bien, lo manda y avisa. Si no, devuelve el error. */
type Aplicar = (pedido: Pedido, texto: string) => string | null;

const MARCAS = ["{saludo}", "{patente}", "{local}", "{negocio}", "{trabajo}", "{precio}"];

/** Un auto inventado, en ese local, para mostrar cómo queda el aviso mientras el dueño lo escribe. */
const ejemplo = (e: Estado, local: LocalId): { cliente: Cliente; lavado: Lavado } => {
  const { catalogo } = e.locales[local];
  // El premium si se ofrece; si no, el primero que se ofrezca.
  const ofrecidos = serviciosOfrecidos(catalogo);
  const servicio = (ofrecidos.find((s) => s.id === "premium") ?? ofrecidos[0])?.id ?? "premium";
  return {
    cliente: { id: "ejemplo", autos: ["AB123CD"], telefono: "", nombre: "Juan", habitual: false, sinPromos: false, descuento: null, promoEn: null, nota: null },
    lavado: {
      id: "ejemplo", clienteId: "ejemplo", patente: "AB123CD", servicio, extras: [], local,
      importe: precioCon(catalogo, servicio, [], null), entro: e.ahora, listo: e.ahora, cobro: null,
    },
  };
};

/** El aviso de auto listo del local con sus marcas, y a los cuántos días se avisa que venció la cera del premium. */
export function AjustesMensajes({ estado, local, aplicar }: { estado: Estado; local: LocalId; aplicar: Aplicar }) {
  const { avisoListo, diasCera } = estado.locales[local];
  const [texto, setTexto] = useState(avisoListo);
  const [error, setError] = useState<string | null>(null);
  const { cliente, lavado } = ejemplo(estado, local);

  const guardar = (nuevo: string, aviso: string) => {
    const problema = aplicar({ tipo: "editarAvisoListo", datos: { local, texto: nuevo } }, aviso);
    setError(problema);
    if (problema) document.getElementById("aviso-listo")?.focus();
    else setTexto(nuevo.trim());
  };

  return (
    <section aria-labelledby="ajustes-mensajes">
      <h2 id="ajustes-mensajes" className="text-xl font-medium">Mensajes</h2>
      <p className="mt-1 text-tinta-suave">
        Lo que le llega al cliente cuando el auto está listo en {nombreLocal(estado, local)}, escrito como lo dirías vos.
      </p>

      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          guardar(texto, "Aviso de auto listo guardado.");
        }}
        noValidate
        className="mt-5 grid gap-5 border-t-2 border-tinta pt-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]"
      >
        <div>
          <label htmlFor="aviso-listo" className="mb-1 block font-medium">Aviso de auto listo</label>
          <textarea
            id="aviso-listo"
            value={texto}
            onChange={(ev) => setTexto(ev.target.value)}
            rows={6}
            maxLength={600}
            aria-invalid={Boolean(error)}
            aria-describedby="aviso-listo-ayuda aviso-listo-error"
            className="campo h-auto py-2 leading-snug"
          />
          <p id="aviso-listo-ayuda" className="mt-1.5 text-sm text-tinta-suave">
            Se completan solas con cada auto: <span className="font-mono">{MARCAS.join(" ")}</span>. La patente no se puede sacar.
          </p>
          {error ? <p id="aviso-listo-error" className="mt-1.5 text-sm font-medium text-error">{error}</p> : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="submit" disabled={texto.trim() === avisoListo} className="boton boton-secundario disabled:opacity-40">
              Guardar
            </button>
            {avisoListo !== AVISO_LISTO_ORIGINAL ? (
              <button type="button" onClick={() => guardar(AVISO_LISTO_ORIGINAL, "Aviso de auto listo: volvió al original.")} className="boton text-tinta-suave hover:text-tinta">
                Volver al original
              </button>
            ) : null}
          </div>
        </div>
        <div>
          <p className="mb-1 text-sm text-tinta-suave">Así le llega, con un auto de ejemplo</p>
          <div className="rounded-lg bg-chat p-3">
            <Burbuja texto={autoListo(cliente, lavado, texto.trim() || " ", estado.locales[local].catalogo, estado.negocio, nombreLocal(estado, local))} />
          </div>
        </div>
      </form>

      <ul className="mt-6 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde">
        <FilaAjuste
          key={`cera-${diasCera}`}
          titulo="Premium"
          detalle="Avisa que venció la cera, para ofrecer otro."
          campos={[{ id: "dias-cera", rotulo: "Días después del lavado", valor: String(diasCera), ancho: "w-48", numerico: true, max: 3 }]}
          guardar={([dias]) => aplicar({ tipo: "editarDiasCera", datos: { local, texto: dias } }, `El aviso del premium sale a los ${dias.trim()} días.`)}
        />
      </ul>
    </section>
  );
}
