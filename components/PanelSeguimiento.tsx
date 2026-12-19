import { promoRecontacto } from "@/lib/mensajes";
import { DESCUENTO_RECONTACTO } from "@/lib/negocio";
import { pasadosDeRitmo, puedeContactar, seguimientos, textoPerdidosParaTodos, type Seguimiento } from "@/lib/seguimiento";
import type { Estado, LocalId } from "@/lib/tipos";
import { Burbuja } from "./Burbuja";
import { Chapa } from "./Chapa";
import { whatsappManda } from "@/lib/whatsapp";
import type { Hacer } from "./Demo";
import { paraTodos } from "./PromosActivas";

const clientes = (n: number) => (n === 1 ? "1 cliente" : `${n} clientes`);
const LISTA = "mt-4 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde";

/** En qué quedó cada atrasado en el local: lo que ya se hizo y lo que falta. */
function enQueQuedo(e: Estado, local: LocalId, s: Seguimiento): string {
  const { avisos, contactos } = e.locales[local];
  const desde = (a: { clienteId: string; hora: number }) => a.clienteId === s.cliente.id && a.hora > s.ultimo.entro;
  if (avisos.some((a) => a.tipo === "recontactar" && !a.resuelto && desde(a))) return "Para recontactar: está en Notificaciones";
  if (contactos.some((c) => c.tipo === "recontacto" && desde(c))) return "Recontactado";
  if (contactos.some((c) => c.tipo === "recordatorio" && desde(c))) return "Recordatorio por WhatsApp";
  if (avisos.some((a) => a.tipo === "recordatorio" && !a.resuelto && desde(a))) return "El recordatorio espera tu aprobación";
  return whatsappManda() ? "El recordatorio sale con el cierre de las 21" : "A las 21 te aparece en Notificaciones para mandarle el recordatorio";
}

/**
 * Clientes → Seguimiento: quién se pasó de su ritmo y en qué etapa está, y la
 * lista aparte de los perdidos para una campaña puntual.
 */
export function PanelSeguimiento(props: { estado: Estado; local: LocalId; hacer: Hacer; verFicha: (clienteId: string) => void }) {
  const { estado, local, hacer, verFicha } = props;
  const todos = seguimientos(estado, local);
  const atrasados = pasadosDeRitmo(estado, local);
  const perdidos = todos.filter((s) => s.etapa === "perdido");
  const aMandar = perdidos.filter((s) => puedeContactar(estado, local, s.cliente.id));
  const { diasPerdido, diasEntreMensajes, textoPromo } = estado.locales[local].seguimiento;

  const fila = (s: Seguimiento, detalle: string) => (
    <li key={s.cliente.id}>
      <button type="button" onClick={() => verFicha(s.cliente.id)} className="flex w-full items-center gap-4 py-3 text-left hover:bg-hundido">
        <Chapa patente={s.ultimo.patente} />
        <span className="min-w-0 flex-1 leading-snug">
          <span className="block truncate font-medium">{s.cliente.nombre ?? s.cliente.telefono}</span>
          <span className="text-tinta-suave">
            Viene cada {s.ritmo} días · hace {s.dias} que no viene. {detalle}
          </span>
        </span>
        <span className="hidden shrink-0 pr-1 text-sm font-medium text-tinta-suave sm:inline">Ver ficha</span>
      </button>
    </li>
  );

  return (
    <div className="space-y-10 bajita:space-y-8">
      <section aria-labelledby="atrasados">
        <h2 id="atrasados" className="text-xl font-medium">
          Se pasaron de su ritmo <span className="text-tinta-suave">({atrasados.length})</span>
        </h2>
        <p className="mt-1 text-tinta-suave">
          El ritmo es cada cuántos días viene cada uno. Al pasarse, a las 21 te aparece en Notificaciones un recordatorio sin descuento
          para mandárselo; si sigue sin venir, para recontactarlo.
        </p>
        {atrasados.length === 0 ? (
          <p className="mt-4 border-t-2 border-tinta pt-4 text-tinta-suave">Todos vienen a su ritmo.</p>
        ) : (
          <ul className={LISTA}>{atrasados.map((s) => fila(s, enQueQuedo(estado, local, s)))}</ul>
        )}
      </section>

      <section aria-labelledby="perdidos">
        <h2 id="perdidos" className="text-xl font-medium">
          Perdidos <span className="text-tinta-suave">({perdidos.length})</span>
        </h2>
        <p className="mt-1 text-tinta-suave">
          Más de {diasPerdido} días sin venir. Ya no reciben avisos: quedan acá para una campaña puntual.
        </p>
        {perdidos.length === 0 ? (
          <p className="mt-4 border-t-2 border-tinta pt-4 text-tinta-suave">No hay clientes perdidos.</p>
        ) : (
          <>
            <ul className={LISTA}>{perdidos.map((s) => fila(s, ""))}</ul>
            <div className="mt-5 grid items-start gap-4 md:grid-cols-[minmax(0,26rem)_auto]">
              <div className="rounded-lg bg-chat p-3">
                <Burbuja texto={promoRecontacto(perdidos[0].cliente, textoPromo, DESCUENTO_RECONTACTO, estado.negocio)} />
              </div>
              {aMandar.length > 0 ? (
                <button
                  type="button"
                  className="boton boton-principal whitespace-nowrap"
                  onClick={() =>
                    hacer({ tipo: "mandarAPerdidos", datos: { local } }, paraTodos(aMandar.length, textoPerdidosParaTodos(estado, local)))
                  }
                >
                  Mandarles la promo ({clientes(aMandar.length)})
                </button>
              ) : (
                <p className="font-medium text-listo">
                  Ya tienen la promo. Para no cansarlos, no se les manda otra por {diasEntreMensajes} días.
                </p>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
