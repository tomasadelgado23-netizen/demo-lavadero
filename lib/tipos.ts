export type LocalId = 1 | 2;
export type ServicioId = "tradicional" | "intermedio" | "premium" | "superPremium";
export type ExtraId = "motor" | "chasis" | "matafuego";

/** Un cliente es una patente: es lo que el encargado tiene adelante. */
export type Cliente = {
  id: string;
  patente: string;
  telefono: string;
  /** El encargado no lo pide; solo lo tienen los clientes de ejemplo. */
  nombre: string | null;
  /** De ejemplo: viene todas las semanas cuando se adelanta el reloj. */
  habitual: boolean;
  /** Pidió la baja: no recibe recordatorios ni promos. */
  sinPromos: boolean;
  /** Porcentaje prometido, que se descuenta en el próximo lavado. */
  descuento: number | null;
  promoEn: number | null;
  /** Lo que el encargado tiene que saber de este auto: "sin siliconas". */
  nota: string | null;
};

export type Lavado = {
  id: string;
  clienteId: string;
  local: LocalId;
  servicio: ServicioId;
  extras: ExtraId[];
  /** Pesos enteros, con el descuento ya aplicado. */
  importe: number;
  entro: number;
  /** `null` mientras se está lavando. Solo lo listo factura. */
  listo: number | null;
};

export type Mensaje = {
  id: string;
  de: "cliente" | "dueno" | "bot" | "encargado";
  texto: string;
  hora: number;
  /** Data URL de la foto sacada, o "ejemplo" para la ilustración. */
  foto?: string;
};

export type Aviso = {
  id: string;
  clienteId: string;
  tipo: "reserva" | "persona";
  texto: string;
  hora: number;
  resuelto: boolean;
};

/** Lo que el cliente ya dijo de una reserva a medio armar. */
export type ReservaParcial = {
  dia: number | null;
  /** Minutos desde las 0 hs. */
  minutos: number | null;
  local: LocalId | null;
};

export type Estado = {
  /** Reloj de la demo: hora de pared guardada como si fuera UTC. */
  ahora: number;
  secuencia: number;
  clientes: Cliente[];
  lavados: Lavado[];
  chats: Record<string, Mensaje[]>;
  chatDueno: Mensaje[];
  avisos: Aviso[];
  pendientes: Record<string, ReservaParcial>;
  /** De quién es el teléfono que se ve en pantalla. */
  clienteActivo: string | null;
};
