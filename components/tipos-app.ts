import type { Pedido } from "@/lib/comandos";

/**
 * La confirmación de lo último que se hizo. Con `enlace`, el WhatsApp para
 * mandar desde el teléfono (S7: todavía no sale nada solo). Con `deshacer`, el
 * pedido que vuelve atrás (por ejemplo, un cobro). `noSeGuardo`: un rechazo, que no
 * vuelve a salir.
 */
export type Novedad = { texto: string; enlace?: string | null; deshacer?: Pedido; noSeGuardo?: true };
/** Lo que hace el usuario es un pedido: la app lo vuelve un comando (con id, hora y local) y lo manda. */
export type Hacer = (pedido: Pedido, novedad?: Novedad) => void;
