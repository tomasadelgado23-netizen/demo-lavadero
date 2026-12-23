import { useState } from "react";
import { hora } from "@/lib/formato";
import { resumenEnNumeros, type ResumenEnNumeros } from "@/lib/resumen-21";
import type { Estado } from "@/lib/tipos";
import { enlaceParaElegir } from "@/lib/telefono";
import { Burbuja } from "./Burbuja";
import { CopiarTexto } from "./CopiarTexto";
import { TARJETA } from "./FinanzasSecciones";
import { Opciones } from "./Opciones";
import { ResumenNumeros } from "./ResumenNumeros";

type Ver = "numeros" | "mensaje";
const VISTAS: { valor: Ver; texto: string }[] = [
  { valor: "numeros", texto: "Números" },
  { valor: "mensaje", texto: "Mensaje" },
];
const Hora = ({ t }: { t: number }) => <span className="font-mono tabular-nums">{hora(t)}</span>;

/** Sin WhatsApp conectado (S7) no le llega solo: se manda desde el WhatsApp propio, eligiendo a quién. */
const Mandar = ({ texto }: { texto: string }) => (
  <a href={enlaceParaElegir(texto)} target="_blank" rel="noopener noreferrer" className="boton boton-principal w-full whitespace-nowrap">
    Mandármelo por WhatsApp
  </a>
);

/**
 * El resumen del dueño de las 21 (S21), siempre de hoy y de los dos locales.
 * El día lo cierra el servidor a las 21 (S5); acá se ve y se manda. «Números» y «Mensaje» salen de las mismas cifras, así que nunca se
 * contradicen, y dan peso por peso lo mismo que Caja.
 */
export function ResumenDeLas21({ estado, verClientes }: { estado: Estado; verClientes: () => void }) {
  const [ver, setVer] = useState<Ver>("numeros");
  const n = resumenEnNumeros(estado);
  return (
    <section aria-labelledby="resumen-21" className={`${TARJETA} mb-16 grid gap-4 lg:mb-4`}>
      <header className="grid gap-3 border-b border-borde pb-3.5 @2xl:flex @2xl:flex-wrap @2xl:items-center @2xl:gap-x-4">
        <div className="min-w-0 @2xl:mr-auto">
          <h3 id="resumen-21" className="text-xl leading-tight font-semibold">Resumen de las 21</h3>
          <p className="mt-0.5 text-sm text-tinta-suave">
            Hoy, los dos locales ·{" "}
            {n.salio ? <>el día cerró a las <Hora t={n.sale} /></> : <>así va a las <Hora t={estado.ahora} />, el día cierra a las <Hora t={n.sale} /></>}
          </p>
        </div>
        <div className="grid @2xl:flex @2xl:items-center @2xl:gap-3">
          <Opciones nombre="resumen-21-ver" rotulo="Ver el resumen como" opciones={VISTAS} valor={ver} alCambiar={setVer} />
          <div className="hidden @2xl:block">
            <Mandar texto={n.texto} />
          </div>
        </div>
      </header>

      <div className="grid content-start gap-3 @2xl:min-h-59">
        {ver === "numeros" ? <ResumenNumeros estado={estado} n={n} verClientes={verClientes} /> : <Mensaje n={n} />}
      </div>

      <div className="@2xl:hidden">
        <Mandar texto={n.texto} />
      </div>
    </section>
  );
}

/** La vista «Mensaje»: el texto exacto, en la burbuja, para copiarlo. */
function Mensaje({ n }: { n: ResumenEnNumeros }) {
  return (
    <div className="grid items-start gap-3 @2xl:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] @2xl:gap-6">
      <div className="rounded-lg bg-chat p-2 @2xl:p-3">
        <Burbuja texto={n.texto} hora={n.sale} />
      </div>
      <div className="grid gap-3 pt-1 @2xl:justify-items-start">
        <p className="text-tinta-suave">Es el texto exacto para mandarte por WhatsApp.</p>
        <CopiarTexto texto={n.texto} />
      </div>
    </div>
  );
}
