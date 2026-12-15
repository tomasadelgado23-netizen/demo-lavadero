import { recibirDeCliente } from "../bot";
import { avisosAbiertos } from "../consultas";
import { DIA, MINUTO, inicioDelDia } from "../formato";
import { crearSemilla } from "../semilla";
import type { Cliente, Estado, Lavado, LocalId } from "../tipos";

/** Martes 8/12/2026, 17:30. */
export const HOY = Date.UTC(2026, 11, 8);
export const nuevo = () => crearSemilla(HOY);

/** Sin clientes ni actividad: cada prueba arma los suyos. */
export function vacio(): Estado {
  const s = nuevo();
  const limpio = (local: LocalId) => ({ ...s.locales[local], avisos: [], chats: {}, contactos: [], pendientes: {} });
  return { ...s, clientes: [], lavados: [], locales: { 1: limpio(1), 2: limpio(2) } };
}

/** Juan lava en el Local 2: vino hace `dias` días (uno por visita). */
export function conJuan(e: Estado, dias: number[]): Estado {
  const cliente: Cliente = {
    id: "juan", autos: ["AB123CD"], telefono: "3515550001", nombre: "Juan Pérez", habitual: false,
    sinPromos: false, descuento: null, promoEn: null, nota: null,
  };
  const lavados: Lavado[] = dias.map((d, i) => {
    const entro = inicioDelDia(e.ahora) - d * DIA + 10 * 60 * MINUTO;
    return {
      id: `juan-${i}`, clienteId: "juan", patente: "AB123CD", local: 2, servicio: "tradicional", extras: [],
      importe: 30000, entro, listo: entro + 60 * MINUTO, cobro: null,
    };
  });
  return { ...e, clientes: [...e.clientes, cliente], lavados: [...e.lavados, ...lavados] };
}

/** Juan reserva por el WhatsApp del Local 2 para el sábado 12/12 a las 10. */
export const reservado = (dias: number[] = [5]) => recibirDeCliente(conJuan(vacio(), dias), 2, "juan", "el sábado a la mañana");
export const deJuan = (e: Estado, local: LocalId) => avisosAbiertos(e, local).filter((a) => a.clienteId === "juan");
