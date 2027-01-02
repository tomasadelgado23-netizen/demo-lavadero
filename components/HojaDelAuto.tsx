import { useEffect, useRef, useState, type MouseEvent } from "react";
import { NOTA_PROMO_NUEVOS, promoNoAplicada } from "@/lib/consultas";
import { cuentasDe } from "@/lib/cuentas";
import { estadoDe } from "@/lib/lugares";
import { precioDeLista, trabajoDe } from "@/lib/negocio";
import type { Estado, Lavado } from "@/lib/tipos";
import { toques } from "@/lib/toques";
import { AnularLavado, CambiarHora, CambiarServicio } from "./AccionesDelAuto";
import { Chapa } from "./Chapa";
import { CobrarAuto } from "./CobrarAuto";
import { DetalleDelAuto } from "./DetalleDelAuto";
import { HojaCarga } from "./HojaCarga";
import { PanelAvisar } from "./PanelAvisar";
import type { Hacer } from "./tipos-app";
import { useCobro } from "./usarCobro";

export type PasoHoja = "detalle" | "aviso" | "cobrar" | "hora" | "servicio" | "anular";
export type AbrirHoja = (ev: Pick<MouseEvent, "timeStamp">, lavado: Lavado, paso?: PasoHoja) => void;

/** La etapa con la que se abrió: si otro equipo mueve el auto, el paso ya no vale. */
export const etapaDeLaHoja = (l: Lavado) => `${l.detailing ? "detailing" : "lavado"}-${estadoDe(l)}`;

/**
 * Qué auto está abierto y en qué paso. Sale siempre del estado de ahora: si otro
 * equipo lo pasó de etapa, vuelve al detalle; si ya no está o se cobró, se cierra.
 */
export function useHojaDelAuto(estado: Estado) {
  const [hoja, setHoja] = useState<{ id: string; paso: PasoHoja; etapa: string } | null>(null);
  const lavado = hoja ? estado.lavados.find((l) => l.id === hoja.id && !l.cobro) : undefined;
  // Se olvida: si el auto vuelve a aparecer, la hoja no se abre sola.
  if (hoja && !lavado) setHoja(null);
  const movido = hoja !== null && lavado !== undefined && hoja.etapa !== etapaDeLaHoja(lavado);
  // También se olvida el paso: si el auto vuelve a esa etapa, «Listo y avisar» no reaparece solo.
  if (movido) setHoja({ id: hoja.id, paso: "detalle", etapa: etapaDeLaHoja(lavado) });
  const vista = hoja && lavado ? { lavado, paso: movido ? ("detalle" as const) : hoja.paso } : null;
  /** Con pausa: el segundo toque de un doble toque caería en lo que aparece en ese lugar (QA final, S4). */
  const abrir: AbrirHoja = (ev, l, paso = "detalle") => {
    if (toques.abrir(ev.timeStamp)) setHoja({ id: l.id, paso, etapa: etapaDeLaHoja(l) });
  };
  return { vista, abrir, cerrar: () => setHoja(null) };
}

const TITULO: Record<Exclude<PasoHoja, "detalle">, string> = { aviso: "Listo", cobrar: "Cobrar", hora: "Cambiar hora", servicio: "Cambiar servicio", anular: "Anular lavado" };

/** El auto elegido, al costado. Cada paso cambia el contenido de la misma hoja: nunca hay una sobre otra (S5). */
export function HojaDelAuto(props: { estado: Estado; hacer: Hacer; vista: { lavado: Lavado; paso: PasoHoja } | null; ir: AbrirHoja; cerrar: () => void }) {
  const { estado, hacer, vista, ir, cerrar } = props;
  const paso = vista?.paso;
  return (
    <HojaCarga
      abierta={vista !== null}
      cerrar={cerrar}
      primerCampo="[data-paso]"
      cerrarTexto="Cerrar"
      titulo={!vista || !paso || paso === "detalle" ? <span className="sr-only">{vista?.lavado.patente}</span> : TITULO[paso]}
    >
      {vista ? <Paso key={vista.paso} estado={estado} hacer={hacer} lavado={vista.lavado} paso={vista.paso} ir={ir} cerrar={cerrar} /> : null}
    </HojaCarga>
  );
}

function Paso({ estado, hacer, lavado: l, paso, ir, cerrar }: { estado: Estado; hacer: Hacer; lavado: Lavado; paso: PasoHoja; ir: AbrirHoja; cerrar: () => void }) {
  const raiz = useRef<HTMLDivElement>(null);
  // Al cambiar de paso, el botón tocado ya no está: el foco sigue en el contenido nuevo, y no en un
  // botón: con Enter apretado, «Cobrar» seguiría de largo a «Efectivo».
  useEffect(() => {
    raiz.current?.focus();
  }, []);
  // Lo hecho cierra la hoja: la confirmación, con «Deshacer» o «Abrir en WhatsApp», queda a la vista.
  const hacerYCerrar: Hacer = (pedido, novedad) => {
    cerrar();
    hacer(pedido, novedad);
  };
  const cobro = useCobro(hacerYCerrar, true);
  const volver = (ev: Pick<MouseEvent, "timeStamp">) => ir(ev, l, "detalle");

  return (
    <div ref={raiz} data-paso={paso} tabIndex={-1} className="barra-con-mouse outline-none grid min-h-0 flex-1 content-start gap-5.5 overflow-y-auto px-7 pt-2 pb-6 max-lg:px-4">
      {paso === "detalle" ? (
        <DetalleDelAuto lavado={l} estado={estado} hacer={hacerYCerrar} ir={ir} />
      ) : (
        <>
          <div className="flex items-center gap-3.5 leading-snug">
            <Chapa patente={l.patente} />
            <p className="min-w-0 wrap-anywhere">
              {l.modelo ? <span className="block font-medium">{l.modelo}</span> : null}
              <span className="block text-tinta-suave">{trabajoDe(estado, l)}</span>
            </p>
          </div>
          {paso === "aviso" ? <PanelAvisar lavado={l} estado={estado} hacer={hacerYCerrar} /> : null}
          {paso === "cobrar" ? (
            <>
              {promoNoAplicada(estado, l) ? <p className="text-tinta-suave">{NOTA_PROMO_NUEVOS}</p> : null}
              <CobrarAuto
                id={`medios-${l.id}`}
                lavado={l}
                lista={precioDeLista(l)}
                cuentas={cuentasDe(estado)}
                angosto
                alCobrar={(ev, medio, cuenta, importe) => {
                  if (toques.accion(ev.timeStamp)) cobro.cobrarUno(ev, l, medio, cuenta, importe);
                }}
              />
            </>
          ) : null}
          {paso === "hora" ? <CambiarHora lavado={l} estado={estado} hacer={hacerYCerrar} volver={volver} /> : null}
          {paso === "servicio" ? <CambiarServicio lavado={l} estado={estado} hacer={hacer} cerrar={cerrar} volver={volver} /> : null}
          {paso === "anular" ? <AnularLavado lavado={l} hacer={hacerYCerrar} volver={volver} /> : null}
        </>
      )}
    </div>
  );
}
