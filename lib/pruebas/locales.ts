import { cargarAuto } from "../acciones";
import { DIA, MINUTO, inicioDelDia } from "../formato";
import { crearSemilla } from "../semilla";
import type { Cliente, Estado, Lavado, LocalId } from "../tipos";
import { secarYListo } from "./listo";

export const HOY = Date.UTC(2026, 11, 8);
export const nuevo = () => crearSemilla(HOY);

/** Sin clientes ni actividad: cada prueba arma los suyos. */
export function vacio(): Estado {
  const s = nuevo();
  const limpio = (local: LocalId) => ({ ...s.locales[local], avisos: [], chats: {}, contactos: [] });
  return { ...s, clientes: [], lavados: [], locales: { 1: limpio(1), 2: limpio(2) } };
}

/** Un cliente con visitas terminadas hace `dias` días en cada local. */
export function conCliente(e: Estado, id: string, visitas: Partial<Record<LocalId, number[]>>, cambio: Partial<Cliente> = {}): Estado {
  const cliente: Cliente = {
    id, autos: ["AB123CD"], telefono: "3515550001", nombre: "Juan Pérez", habitual: false,
    sinPromos: false, descuento: null, promoEn: null, nota: null, ...cambio,
  };
  const lavados: Lavado[] = ([1, 2] as const).flatMap((local) =>
    (visitas[local] ?? []).map((d, i) => {
      const entro = inicioDelDia(e.ahora) - d * DIA + 10 * 60 * MINUTO;
      return {
        id: `${id}-${local}-${i}`, clienteId: id, patente: cliente.autos[0], local, servicio: "tradicional" as const,
        extras: [], importe: 30000, entro, listo: entro + 60 * MINUTO, cobro: null,
      };
    }),
  );
  return { ...e, clientes: [...e.clientes, cliente], lavados: [...e.lavados, ...lavados] };
}

export function cargarYTerminar(e: Estado, local: LocalId, datos: { patente: string; telefono: string; nombre?: string }) {
  const r = cargarAuto(e, { nombre: "Rita Benítez", ...datos, servicio: "tradicional", local });
  if (!r.ok) throw new Error(JSON.stringify(r.errores));
  const lavado = r.estado.lavados.at(-1) as Lavado;
  return { e: secarYListo(r.estado, lavado.id), lavado };
}
