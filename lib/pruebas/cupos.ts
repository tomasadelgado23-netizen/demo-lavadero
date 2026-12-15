import { recibirDeCliente } from "../bot";
import { chatDe } from "../consultas";
import { DIA, MINUTO } from "../formato";
import type { Cliente, Estado, LocalId } from "../tipos";
import { HOY, conJuan, vacio } from "./reserva";

export { HOY };
/** Miércoles 9/12 a las 0: «mañana» para la prueba. */
export const MANANA = HOY + DIA;
export const a = (dia: number, horas: number, minutos = 0) => dia + (horas * 60 + minutos) * MINUTO;

/** Juan (Local 2) y nada más. Martes 8/12, 17:30, con la agenda de arranque: de 9 a 19, domingo cerrado, 3 autos por turno. */
export const base = () => conJuan(vacio(), [5]);

const NOMBRES = ["Ana", "Bea", "Ceci", "Dani", "Eli", "Fede", "Gabi", "Hugo"];
let siguiente = 0;

/** `n` clientes nuevos le escriben `texto` al WhatsApp de `local`. */
export function reservan(e: Estado, local: LocalId, n: number, texto: string): Estado {
  return Array.from({ length: n }).reduce<Estado>((x) => {
    const k = siguiente++;
    const cliente: Cliente = {
      id: `p${k}`, autos: [`AC${100 + k}DE`], telefono: `35155510${String(k).padStart(2, "0")}`,
      nombre: `${NOMBRES[k % NOMBRES.length]} Prueba`, habitual: false, sinPromos: false, descuento: null, promoEn: null, nota: null,
    };
    return recibirDeCliente({ ...x, clientes: [...x.clientes, cliente] }, local, cliente.id, texto);
  }, e);
}

/** Juan le escribe al WhatsApp del Local 2. */
export const juanEscribe = (e: Estado, texto: string) => recibirDeCliente(e, 2, "juan", texto);
export const ultimoDeJuan = (e: Estado) => chatDe(e, 2, "juan").at(-1)?.texto;
export const reservasDe = (e: Estado, local: LocalId, clienteId: string) =>
  e.locales[local].avisos.filter((x) => x.tipo === "reserva" && x.clienteId === clienteId);
