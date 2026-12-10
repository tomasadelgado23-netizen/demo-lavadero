export type LocalId = 1 | 2;
export type ServicioId = "tradicional" | "intermedio" | "premium" | "superPremium";
export type ExtraId = "motor" | "chasis" | "matafuego";
/** Efectivo o una de las cuentas donde entran las transferencias. */
export type MedioId = "efectivo" | "nacion" | "bancor" | "mercadoPago";
/** En qué se fue un gasto. */
export type CategoriaId = "insumos" | "personal" | "servicios" | "otro";

/** Un cliente es una persona (su teléfono) con sus autos: "el de la mujer y el de él". */
export type Cliente = {
  id: string;
  /** Patentes, en el orden en que las trajo. Nunca vacío. */
  autos: string[];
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
  /** Cuál de sus autos se lavó. */
  patente: string;
  local: LocalId;
  servicio: ServicioId;
  extras: ExtraId[];
  /** Pesos enteros, con el descuento ya aplicado. */
  importe: number;
  entro: number;
  /** `null` mientras se está lavando. Solo lo listo factura. */
  listo: number | null;
  /** `null` mientras no lo pagó: está "por cobrar". */
  cobro: { medio: MedioId; hora: number } | null;
};

export type Gasto = {
  id: string;
  local: LocalId;
  concepto: string;
  /** Pesos enteros. */
  monto: number;
  /** Solo los de efectivo salen de la caja. */
  medio: MedioId;
  categoria: CategoriaId;
  hora: number;
};

/** Lo que el encargado contó en la caja. El esperado y la diferencia se calculan. */
export type Arqueo = {
  local: LocalId;
  /** Pesos enteros, sin el fondo para dar cambio. */
  contado: number;
  nota: string | null;
  hora: number;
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
  /** "premium": se le venció la cera y conviene ofrecerle otro. */
  tipo: "reserva" | "persona" | "premium";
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
  gastos: Gasto[];
  /** Uno por local y por día: volver a contar pisa el anterior. */
  arqueos: Arqueo[];
  chats: Record<string, Mensaje[]>;
  chatDueno: Mensaje[];
  avisos: Aviso[];
  pendientes: Record<string, ReservaParcial>;
  /** De quién es el teléfono que se ve en pantalla. */
  clienteActivo: string | null;
};
