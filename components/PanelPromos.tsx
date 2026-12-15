import { useState } from "react";
import { avisarPromo, crearPromo, destinatariosDelLocal, mandarMensajeLibre, terminarPromo } from "@/lib/acciones";
import { lavadosDe } from "@/lib/consultas";
import { DIA, diaCorto, inicioDelDia } from "@/lib/formato";
import * as mensajes from "@/lib/mensajes";
import { nombreLocal } from "@/lib/negocio";
import type { Cliente, Estado, LocalId, NuevaPromo, Promo } from "@/lib/tipos";
import { Burbuja } from "./Burbuja";
import type { Hacer } from "./Demo";
import { Opciones } from "./Opciones";
import { Renglon } from "./Renglon";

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
const clientes = (n: number) => (n === 1 ? "1 cliente" : `${n} clientes`);

export const describirPromo = (p: NuevaPromo) =>
  p.tipo === "segundoAuto"
    ? `${p.descuento}% al segundo auto del día`
    : p.tipo === "cadaN"
      ? `Cada ${p.cada} lavados, uno con ${p.descuento}%`
      : `${p.descuento}% en todo el ${diaCorto(p.dia)}`;

/** Lo que le llega a un cliente: el mismo texto que manda `avisarPromo`. */
function textoPara(e: Estado, local: LocalId, c: Cliente, p: NuevaPromo | null) {
  if (!p) return mensajes.traeTuAuto(c, local);
  if (p.tipo === "segundoAuto") return mensajes.promoSegundoAuto(c, p.descuento);
  if (p.tipo === "unDia") return mensajes.promoUnDia(c, p.dia, p.descuento);
  return mensajes.promoCadaN(c, p.cada, p.descuento, p.cada - (lavadosDe(e, local, c.id) % p.cada));
}

/**
 * El armador del local: el dueño elige la promo, ve cómo le llega al cliente y
 * la activa. El descuento se aplica solo al cargar en ese local, y los mensajes
 * van a sus clientes por su WhatsApp.
 */
export function PanelPromos({ estado, local, hacer }: { estado: Estado; local: LocalId; hacer: Hacer }) {
  const [tipo, setTipo] = useState<Tipo>("segundoAuto");
  const [descuento, setDescuento] = useState(30);
  const [cada, setCada] = useState(5);
  const hoy = inicioDelDia(estado.ahora);
  const [dia, setDia] = useState(hoy + DIA);
  const [error, setError] = useState<string | null>(null);
  const [libre, setLibre] = useState("{saludo} ");
  const destinatarios = destinatariosDelLocal(estado, local);
  const { promos } = estado.locales[local];
  const dias = Array.from({ length: 8 }, (_, i) => hoy + i * DIA);

  const nueva: NuevaPromo | null =
    tipo === "segundoAuto" ? { tipo, descuento } : tipo === "cadaN" ? { tipo, cada, descuento } : tipo === "unDia" ? { tipo, dia, descuento } : null;

  const activar = () => {
    if (tipo === "libre") {
      const r = mandarMensajeLibre(estado, local, libre);
      if (!r.ok) return setError(r.errores.mensaje ?? "Revisá el mensaje.");
      setError(null);
      setLibre("{saludo} ");
      hacer(() => r.estado, { texto: `Mensaje enviado a ${clientes(destinatarios.length)}.`, persona: "cliente" });
      return;
    }
    if (!nueva) {
      hacer((e) => avisarPromo(e, local, "traeTuAuto"), { texto: `Mensaje enviado a ${clientes(destinatarios.length)}.`, persona: "cliente" });
      return;
    }
    const r = crearPromo(estado, local, nueva);
    if (!r.ok) return setError(r.errores.promo ?? "Revisá la promo.");
    setError(null);
    hacer(() => r.estado, { texto: `Promo activa: ${describirPromo(nueva)}. Se aplica sola al cargar el auto.` });
  };

  return (
    <div className="space-y-10 bajita:space-y-8">
      <section aria-labelledby="promos-activas">
        <h2 id="promos-activas" className="text-xl font-medium">
          Promos activas <span className="text-tinta-suave">({promos.length})</span>
        </h2>
        <p className="mt-1 text-tinta-suave">
          Las de {nombreLocal(local)}: se aplican solas al cargar el auto ahí. Si dos le tocan al mismo auto, va la mejor: no se suman.
        </p>
        {promos.length === 0 ? (
          <p className="mt-4 border-t-2 border-tinta pt-4 text-tinta-suave">Ninguna. Armá una abajo.</p>
        ) : (
          <ul className="mt-4 divide-y divide-borde border-t-2 border-b border-tinta border-b-borde">
            {promos.map((p: Promo) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <span className="min-w-0 flex-1 font-medium">{describirPromo(p)}</span>
                <button
                  type="button"
                  className="boton boton-secundario whitespace-nowrap"
                  onClick={() => hacer((e) => avisarPromo(e, local, p.id), { texto: `Promo enviada a ${clientes(destinatarios.length)}.`, persona: "cliente" })}
                >
                  Avisar a {clientes(destinatarios.length)}
                </button>
                <button type="button" className="boton text-tinta-suave hover:text-tinta" onClick={() => hacer((e) => terminarPromo(e, local, p.id), { texto: "Promo terminada." })}>
                  Terminar
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="armar-promo">
        <h2 id="armar-promo" className="text-xl font-medium">Armar una promo</h2>
        <div className="mt-4 border-t-2 border-tinta">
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
            <Renglon rotulo="Qué decir" detalle="{saludo} pone «¡Hola, Juan!»" para="mensaje-libre">
              <textarea
                id="mensaje-libre"
                value={libre}
                onChange={(ev) => {
                  setLibre(ev.target.value);
                  setError(null);
                }}
                rows={4}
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
            <Renglon rotulo="Mensaje" detalle="Así le llega">
              <div className="rounded-lg bg-chat p-3 md:max-w-md">
                <Burbuja texto={tipo === "libre" ? mensajes.libre(destinatarios[0], libre.trim() || "…") : textoPara(estado, local, destinatarios[0], nueva)} />
              </div>
            </Renglon>
          ) : null}
          <div className="pt-5 lg:pl-[calc(9rem+1.5rem)] bajita:pt-4">
            <button type="button" onClick={activar} className="boton boton-principal w-full text-lg sm:w-auto sm:px-10">
              {nueva ? "Activar promo" : `Mandar a ${clientes(destinatarios.length)}`}
            </button>
            {nueva ? <p className="mt-2 text-sm text-tinta-suave">Después de activarla, podés avisarles a los clientes desde Promos activas.</p> : null}
            {error ? <p role="alert" className="mt-2 font-medium text-error">{error}</p> : null}
          </div>
        </div>
      </section>
    </div>
  );
}
