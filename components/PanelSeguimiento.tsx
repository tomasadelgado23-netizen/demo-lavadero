import { useState, type MouseEvent } from "react";
import { promoRecontacto } from "@/lib/mensajes";
import { DESCUENTO_RECONTACTO } from "@/lib/negocio";
import { pasadosDeRitmo, perdidos as losPerdidos, puedeContactar, textoPerdidosParaTodos, tienePromo, type Seguimiento } from "@/lib/seguimiento";
import type { Estado, LocalId } from "@/lib/tipos";
import { toques } from "@/lib/toques";
import { explicacionDelRitmo, whatsappManda } from "@/lib/whatsapp";
import { Flecha } from "./AjustesCampos";
import { Burbuja } from "./Burbuja";
import { Chapa } from "./Chapa";
import type { Hacer } from "./tipos-app";
import { AQuienes, clientes, paraTodos } from "./PromosActivas";

/** Los clientes se muestran de a tantos. */
const TANDA = 50;

/** Lo que ya se hizo con un atrasado; vacío si todavía nada. */
function enQueQuedo(e: Estado, local: LocalId, s: Seguimiento): string {
  const { avisos, contactos } = e.locales[local];
  const desde = (a: { clienteId: string; hora: number }) => a.clienteId === s.cliente.id && a.hora > s.ultimo.entro;
  if (avisos.some((a) => a.tipo === "recontactar" && !a.resuelto && desde(a))) return "En Avisos";
  if (contactos.some((c) => c.tipo === "recontacto" && desde(c))) return "Recontactado";
  if (contactos.some((c) => c.tipo === "recordatorio" && desde(c))) return "Con recordatorio";
  if (avisos.some((a) => a.tipo === "recordatorio" && !a.resuelto && desde(a))) return "En Avisos";
  return "";
}

function Lista({ gente, detalle, verFicha }: { gente: Seguimiento[]; detalle?: (s: Seguimiento) => string; verFicha: (clienteId: string) => void }) {
  const [cuantos, setCuantos] = useState(TANDA);
  return (
    <>
      <ul className="mt-2">
        {gente.slice(0, cuantos).map((s) => (
          <li key={s.cliente.id}>
            <button
              type="button"
              onClick={(ev) => {
                if (toques.abrir(ev.timeStamp)) verFicha(s.cliente.id);
              }}
              className="-mx-3 flex min-h-16 w-[calc(100%+1.5rem)] items-center gap-4 rounded-[10px] px-3 py-2.5 text-left hover:bg-superficie"
            >
              <Chapa patente={s.ultimo.patente} />
              <span className="min-w-0 flex-1 leading-snug">
                <span className="block truncate font-medium tabular-nums">{s.cliente.nombre ?? s.cliente.telefono}</span>
                <span className="block text-tinta-suave tabular-nums">
                  Viene cada {s.ritmo} días y hace {s.dias} que no viene
                </span>
                {detalle?.(s) ? <span className="block text-tinta-suave sm:hidden">{detalle(s)}</span> : null}
              </span>
              {detalle?.(s) ? <span className="shrink-0 text-tinta-suave max-sm:hidden">{detalle(s)}</span> : null}
              <Flecha />
            </button>
          </li>
        ))}
      </ul>
      {gente.length > cuantos ? (
        <button type="button" onClick={() => setCuantos(cuantos + TANDA)} className="boton boton-secundario mt-4">
          Ver más
        </button>
      ) : null}
    </>
  );
}

/**
 * Clientes → Seguimiento: quién se pasó de su ritmo y en qué etapa está, y la
 * lista aparte de los perdidos para una campaña puntual.
 */
export function PanelSeguimiento(props: { estado: Estado; local: LocalId; hacer: Hacer; verFicha: (clienteId: string) => void }) {
  const { estado, local, hacer, verFicha } = props;
  const atrasados = pasadosDeRitmo(estado, local);
  const perdidos = losPerdidos(estado, local);
  const aMandar = perdidos.filter((s) => puedeContactar(estado, local, s.cliente.id));
  const { diasPerdido, diasEntreMensajes, textoPromo } = estado.locales[local].seguimiento;

  const plazo = diasEntreMensajes === 1 ? "1 día" : `${diasEntreMensajes} días`;
  /** Por qué a este perdido no se le manda ahora; vacío si se le manda (QA total, S17). */
  const porQueNo = (s: Seguimiento) => (puedeContactar(estado, local, s.cliente.id) ? "" : tienePromo(estado, local, s.cliente) ? "Ya tiene la promo" : "Le llegó otro mensaje");
  const mandar = (ev: MouseEvent) => {
    if (toques.accion(ev.timeStamp)) hacer({ tipo: "mandarAPerdidos", datos: { local } }, paraTodos(aMandar.length, textoPerdidosParaTodos(estado, local)));
  };

  if (atrasados.length === 0 && perdidos.length === 0) return <p className="text-tinta-suave">Todos vienen a su ritmo.</p>;

  return (
    <div className="space-y-10 bajita:space-y-8">
      {atrasados.length > 0 ? (
        <section aria-labelledby="atrasados">
          <h3 id="atrasados" className="text-lg font-medium" title={explicacionDelRitmo(whatsappManda())}>
            Se pasaron de su ritmo
          </h3>
          <Lista gente={atrasados} detalle={(s) => enQueQuedo(estado, local, s)} verFicha={verFicha} />
        </section>
      ) : null}

      {perdidos.length > 0 ? (
        <section aria-labelledby="perdidos">
          <h3 id="perdidos" className="text-lg font-medium" title={`Más de ${diasPerdido} días sin venir. Ya no aparecen en Avisos`}>
            Perdidos
          </h3>
          <div className="mt-3 grid items-end gap-4 md:grid-cols-[minmax(0,26rem)_auto] md:justify-start">
            <div className="rounded-lg bg-chat p-3">
              <Burbuja texto={promoRecontacto(perdidos[0].cliente, textoPromo, DESCUENTO_RECONTACTO, estado.negocio)} />
            </div>
            {aMandar.length > 0 ? (
              <div className="grid max-w-md justify-items-start gap-3">
                <AQuienes gente={aMandar.map((s) => s.cliente)} />
                <button type="button" className="boton boton-fuerte" onClick={mandar}>
                  {`Mandar promo a ${clientes(aMandar.length)}`}
                </button>
              </div>
            ) : (
              <p className="text-tinta-suave">
                {perdidos.every((s) => tienePromo(estado, local, s.cliente)) ? `Ya tienen la promo. No se les manda otra por ${plazo}.` : `Ya les llegó otro mensaje hace menos de ${plazo}.`}
              </p>
            )}
          </div>
          <Lista gente={perdidos} detalle={porQueNo} verFicha={verFicha} />
        </section>
      ) : null}
    </div>
  );
}
