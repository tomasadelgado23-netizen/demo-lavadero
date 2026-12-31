import { useState, type MouseEvent } from "react";
import { destinatariosDelLocal } from "@/lib/acciones";
import { textoParaTodos } from "@/lib/acciones/promos";
import { pedir, probar } from "@/lib/comandos";
import { lavadosDe } from "@/lib/consultas";
import { DIA, diaCorto, inicioDelDia } from "@/lib/formato";
import * as mensajes from "@/lib/mensajes";
import { nombreLocal } from "@/lib/negocio";
import type { Cliente, Estado, LocalId, NuevaPromo } from "@/lib/tipos";
import { toques } from "@/lib/toques";
import { Burbuja } from "./Burbuja";
import type { Hacer } from "./tipos-app";
import { Opciones } from "./Opciones";
import { AQuienes, PromosActivas, clientes, describirPromo, paraTodos } from "./PromosActivas";
import { Renglon } from "./Renglon";
import { useOcupado } from "./usarOcupado";

type Tipo = NuevaPromo["tipo"] | "traeTuAuto" | "libre";

const TIPOS: { valor: Tipo; texto: string }[] = [
  { valor: "segundoAuto", texto: "Segundo auto" },
  { valor: "cadaN", texto: "Por lavados" },
  { valor: "unDia", texto: "Un día" },
  { valor: "traeTuAuto", texto: "Traé tu auto" },
  { valor: "libre", texto: "Mensaje libre" },
];
const DESCUENTOS = [10, 15, 20, 30, 50].map((d) => ({ valor: d, texto: `${d}%` }));
const CADA = [4, 5, 6, 10].map((n) => ({ valor: n, texto: `Cada ${n}` }));

const DESCUENTO_INICIAL = 30;
const LIBRE_INICIAL = "{saludo} ";

/** Lo que le llega a un cliente: el mismo texto que manda `avisarPromo`. */
function textoPara(e: Estado, local: LocalId, c: Cliente, p: NuevaPromo | null) {
  if (!p) return mensajes.traeTuAuto(c, nombreLocal(e, local), e.negocio, e.locales[local].horario);
  if (p.tipo === "segundoAuto") return mensajes.promoSegundoAuto(c, p.descuento, e.negocio);
  if (p.tipo === "unDia") return mensajes.promoUnDia(c, p.dia, p.descuento, e.negocio);
  return mensajes.promoCadaN(c, p.cada, p.descuento, p.cada - (lavadosDe(e, local, c.id) % p.cada), e.negocio);
}

/**
 * El armador del local: el dueño elige la promo, ve cómo le llega al cliente y
 * la activa. El descuento se aplica solo al cargar en ese local, y los mensajes
 * van a sus clientes por su WhatsApp.
 */
export function PanelPromos({ estado, local, hacer }: { estado: Estado; local: LocalId; hacer: Hacer }) {
  const [tipo, setTipo] = useState<Tipo>("segundoAuto");
  const [descuento, setDescuento] = useState(DESCUENTO_INICIAL);
  const [cada, setCada] = useState(5);
  const hoy = inicioDelDia(estado.ahora);
  const [dia, setDia] = useState(hoy + DIA);
  const [error, setError] = useState<string | null>(null);
  const [libre, setLibre] = useState(LIBRE_INICIAL);
  useOcupado("mensajeLibre", libre.trim() !== LIBRE_INICIAL.trim());
  useOcupado("promo", tipo !== "segundoAuto" || descuento !== DESCUENTO_INICIAL);
  const destinatarios = destinatariosDelLocal(estado, local);
  const { promos } = estado.locales[local];
  const dias = Array.from({ length: 8 }, (_, i) => hoy + i * DIA);

  const nueva: NuevaPromo | null =
    tipo === "segundoAuto" ? { tipo, descuento } : tipo === "cadaN" ? { tipo, cada, descuento } : tipo === "unDia" ? { tipo, dia, descuento } : null;

  /** Lo que se manda ahora necesita a quién (QA total, S16); una promo se puede activar igual. */
  const sinNadie = !nueva && destinatarios.length === 0;

  const activar = (ev: MouseEvent) => {
    if (sinNadie || !toques.accion(ev.timeStamp)) return;
    if (tipo === "libre") {
      const pedido = pedir("mandarMensajeLibre", { local, texto: libre });
      const r = probar(estado, pedido);
      if (!r.ok) return setError(r.errores.mensaje ?? "Revisá el mensaje.");
      setError(null);
      setLibre(LIBRE_INICIAL);
      hacer(pedido, paraTodos(destinatarios.length, mensajes.libre(mensajes.PARA_TODOS, libre.trim())));
      return;
    }
    if (!nueva) {
      hacer({ tipo: "avisarPromo", datos: { local, promoId: "traeTuAuto" } }, paraTodos(destinatarios.length, textoParaTodos(estado, local, "traeTuAuto")));
      return;
    }
    const pedido = pedir("crearPromo", { local, promo: nueva });
    const r = probar(estado, pedido);
    if (!r.ok) return setError(r.errores.promo ?? "Revisá la promo.");
    setError(null);
    hacer(pedido, { texto: `Promo activa: ${describirPromo(nueva)}. Se aplica sola al cargar el vehículo.` });
  };

  return (
    <div className="space-y-10 bajita:space-y-8">
      <PromosActivas estado={estado} promos={promos} local={local} hacer={hacer} destinatarios={destinatarios} />

      <section aria-labelledby="armar-promo">
        <h3 id="armar-promo" className="text-lg font-medium">Promo nueva</h3>
        <div>
          <Renglon rotulo="Tipo">
            <Opciones nombre="promo-tipo" rotulo="Tipo de promo" opciones={TIPOS} valor={tipo} alCambiar={setTipo} />
          </Renglon>
          {nueva ? (
            <Renglon rotulo="Descuento">
              <div className="md:max-w-md">
                <Opciones nombre="promo-descuento" rotulo="Descuento" opciones={DESCUENTOS} valor={descuento} alCambiar={setDescuento} />
              </div>
            </Renglon>
          ) : null}
          {tipo === "cadaN" ? (
            <Renglon rotulo="Cuántos lavados">
              <div className="md:max-w-md">
                <Opciones nombre="promo-cada" rotulo="Cada cuántos lavados" opciones={CADA} valor={cada} alCambiar={setCada} />
              </div>
            </Renglon>
          ) : null}
          {tipo === "libre" ? (
            <Renglon rotulo="Texto" para="mensaje-libre">
              <textarea
                id="mensaje-libre"
                value={libre}
                onChange={(ev) => {
                  setLibre(ev.target.value);
                  setError(null);
                }}
                rows={4}
                title="{saludo} pone «¡Hola, Juan!»"
                maxLength={500}
                className="campo h-auto py-2 leading-snug md:max-w-xl"
              />
            </Renglon>
          ) : null}
          {tipo === "unDia" ? (
            <Renglon rotulo="Qué día" para="promo-dia">
              <select id="promo-dia" value={dia} onChange={(ev) => setDia(Number(ev.target.value))} className="campo w-auto first-letter:uppercase">
                {dias.map((d) => (
                  <option key={d} value={d}>{d === hoy ? `Hoy, ${diaCorto(d)}` : diaCorto(d)}</option>
                ))}
              </select>
            </Renglon>
          ) : null}
          {destinatarios.length > 0 ? (
            <Renglon rotulo="Así le llega">
              <div className="rounded-lg bg-chat p-3 md:max-w-md">
                <Burbuja texto={tipo === "libre" ? mensajes.libre(destinatarios[0], libre.trim() || "…") : textoPara(estado, local, destinatarios[0], nueva)} />
              </div>
            </Renglon>
          ) : null}
          {!nueva && destinatarios.length > 0 ? (
            <Renglon rotulo="A quiénes">
              <div className="md:max-w-xl @2xl:pt-2.5">
                <AQuienes gente={destinatarios} />
              </div>
            </Renglon>
          ) : null}
          <div className="pt-5 @2xl:pl-[calc(9rem+1.5rem)] bajita:pt-4">
            <button type="button" onClick={activar} disabled={sinNadie} className="boton boton-fuerte max-sm:w-full disabled:opacity-40">
              {nueva ? "Activar promo" : `Mandar a ${clientes(destinatarios.length)}`}
            </button>
            {error ? <p role="alert" className="mt-2 font-medium text-error">{error}</p> : null}
          </div>
        </div>
      </section>
    </div>
  );
}
