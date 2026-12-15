import { delLocal } from "../cambios";
import { chatDe } from "../consultas";
import { DIA, MINUTO, inicioDelDia } from "../formato";
import { crearSemilla } from "../semilla";
import type { Cliente, Estado, Lavado, LocalId } from "../tipos";

export const HOY = Date.UTC(2026, 11, 8);
/** Sin los clientes de ejemplo: cada prueba arma los suyos. Juan va al Local 1. */
export function vacio(): Estado {
  const s = crearSemilla(HOY);
  const limpio = (local: LocalId) => ({ ...s.locales[local], avisos: [], chats: {}, contactos: [] });
  return { ...s, clientes: [], lavados: [], locales: { 1: limpio(1), 2: limpio(2) } };
}

/** Un cliente que vino hace `dias` días (uno por visita). */
export function conCliente(e: Estado, id: string, dias: number[], cambio: Partial<Cliente> = {}): Estado {
  const cliente: Cliente = {
    id, autos: ["AB123CD"], telefono: "3515550001", nombre: "Juan Pérez", habitual: false,
    sinPromos: false, descuento: null, promoEn: null, nota: null, ...cambio,
  };
  const lavados: Lavado[] = dias.map((d, i) => {
    const entro = inicioDelDia(e.ahora) - d * DIA + 10 * 60 * MINUTO;
    return {
      id: `${id}-${i}`, clienteId: id, patente: cliente.autos[0], local: 1, servicio: "tradicional", extras: [],
      importe: 30000, entro, listo: entro + 60 * MINUTO, cobro: null,
    };
  });
  return { ...e, clientes: [...e.clientes, cliente], lavados: [...e.lavados, ...lavados] };
}

/** Lo de este cliente en el Local 1, donde lava. */
export const de = (e: Estado, id: string) => ({
  chat: chatDe(e, 1, id),
  avisos: delLocal(e, 1).avisos.filter((a) => a.clienteId === id),
  abiertos: delLocal(e, 1).avisos.filter((a) => a.clienteId === id && !a.resuelto),
});

/** Los ajustes de ahora, como los escribe el dueño. */
export function textos(e: Estado) {
  const s = delLocal(e, 1).seguimiento;
  return {
    diasPrimeraVez: String(s.diasPrimeraVez),
    diasRecontactar: String(s.diasRecontactar),
    diasPerdido: String(s.diasPerdido),
    diasEntreMensajes: String(s.diasEntreMensajes),
    automatico: s.automatico,
    textoRecordatorio: s.textoRecordatorio,
    textoPromo: s.textoPromo,
  };
}
