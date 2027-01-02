import type { Pedido } from "@/lib/comandos";

/**
 * La confirmación de lo último que se hizo. Con `enlace`, el WhatsApp para
 * mandar desde el teléfono (S7: todavía no sale nada solo). Con `deshacer`, el
 * pedido que vuelve atrás (por ejemplo, un cobro). Lo que no se
 * guardó va aparte (`useAvisos`).
 */
export type Novedad = { texto: string; enlace?: string | null; deshacer?: Pedido };
/** Lo que hace el usuario es un pedido: la app lo vuelve un comando (con id, hora y local) y lo manda. */
export type Hacer = (pedido: Pedido, novedad?: Novedad) => void;
