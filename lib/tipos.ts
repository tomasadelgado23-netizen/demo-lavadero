export type LocalId = 1 | 2;
/**
 * Los de la demo («tradicional», «premium»…) y los que crea el dueño en un local
 * (S37). Un id no cambia nunca: lo guardan los lavados.
 */
export type ServicioId = string;
export type ExtraId = string;
/** Cómo pagó: fijo e igual en los dos locales. Solo el efectivo entra y sale de la caja. */
export type MedioId = "efectivo" | "transferencia" | "credito" | "debito";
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

/** Un servicio de un local. Si no se ofrece, no aparece al cargar, pero los lavados lo siguen nombrando. */
export type Servicio = { id: ServicioId; nombre: string; descripcion: string; precio: number; activo: boolean };
export type Adicional = { id: ExtraId; nombre: string; precio: number; activo: boolean };

/**
 * Lo que arma el dueño en cada local (S19, S37): servicios y adicionales, en el
 * orden en que se ofrecen. No se borran: dejan de ofrecerse.
 */
export type Catalogo = {
  servicios: Servicio[];
  extras: Adicional[];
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

/** De qué local es un gasto. «ambos»: un gasto conjunto, no se reparte ni sale de la caja de ninguno (S33). */
export type LocalDelGasto = LocalId | "ambos";

export type Gasto = {
  id: string;
  local: LocalDelGasto;
  concepto: string;
  /** Pesos enteros. */
  monto: number;
  /** Solo los de efectivo de un local salen de la caja de ese local. */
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
};

export type Aviso = {
  id: string;
  clienteId: string;
  /**
   * "premium": se le venció la cera y conviene ofrecerle otro. "recordatorio":
   * se pasó de su ritmo y el dueño aprueba el recordatorio. "recontactar": sigue
   * sin venir después del recordatorio. "noVino": pasó el día de su reserva y no
   * lavó en ese local.
   */
  tipo: "reserva" | "persona" | "premium" | "recordatorio" | "recontactar" | "noVino";
  texto: string;
  /**
   * Solo en los de reserva: el día (a las 0) y la hora. `revisada`: ya pasó ese
   * día y se vio si vino (si no vino, salió el aviso «noVino»).
   */
  reserva?: { dia: number; minutos: number; revisada: boolean };
  hora: number;
  resuelto: boolean;
};

/** Lo que el cliente ya dijo de una reserva a medio armar. El local es el del número al que escribió. */
export type ReservaParcial = {
  dia: number | null;
  /** Minutos desde las 0 hs. */
  minutos: number | null;
};

/**
 * Lo de cada local: son dos lugares con dos WhatsApp (S32). Ajustes, promos y
 * toda la actividad con los clientes. Los clientes son de los dos: la misma
 * persona (el teléfono) puede ir a cualquiera.
 */
export type DatosLocal = {
  /** Los precios de hoy. Cada lavado guarda su importe: cambiar un precio no cambia el pasado. */
  catalogo: Catalogo;
  /** El aviso de auto listo, con marcas como {patente}. */
  avisoListo: string;
  /** A los cuántos días de un premium se avisa que venció la cera. */
  diasCera: number;
  /** Plazos y textos del seguimiento de los que no vuelven. Los cambia el dueño. */
  seguimiento: AjustesSeguimiento;
  /** Las promos que arma el dueño. Una por tipo. */
  promos: Promo[];
  /** Cada mensaje de venta que salió de este local: para no mandarle de todo y para medir si vuelve. */
  contactos: Contacto[];
  /** El chat de cada cliente con el WhatsApp de este local. */
  chats: Record<string, Mensaje[]>;
  avisos: Aviso[];
  pendientes: Record<string, ReservaParcial>;
  /** De quién es la conversación que se ve en pantalla. */
  clienteActivo: string | null;
};

export type Estado = {
  /** Reloj de la demo: hora de pared guardada como si fuera UTC. */
  ahora: number;
  secuencia: number;
  /** Las personas, de los dos locales. La baja y el descuento personal valen en los dos. */
  clientes: Cliente[];
  lavados: Lavado[];
  gastos: Gasto[];
  /** Uno por local y por día: volver a contar pisa el anterior. */
  arqueos: Arqueo[];
  /** Uno solo, con los dos locales: el dueño es uno. */
  chatDueno: Mensaje[];
  locales: Record<LocalId, DatosLocal>;
};

/**
 * Una promo del armador. «Segundo auto»: otro auto del mismo cliente el mismo
 * día. «Cada N»: el lavado número N, 2N… del cliente. «Un día»: todo lo cargado
 * ese día (`dia` es el día a las 0).
 */
export type NuevaPromo =
  | { tipo: "segundoAuto"; descuento: number }
  | { tipo: "cadaN"; cada: number; descuento: number }
  | { tipo: "unDia"; dia: number; descuento: number };
export type Promo = NuevaPromo & { id: string };

/** Días y textos del seguimiento. Las etapas se cuentan desde la última visita. */
export type AjustesSeguimiento = {
  /** El ritmo de quien vino una sola vez. */
  diasPrimeraVez: number;
  /** Pasado su ritmo más estos días, el equipo recibe el aviso para recontactarlo. */
  diasRecontactar: number;
  /** Desde la última visita: pasa a perdido y sale de los avisos. */
  diasPerdido: number;
  /** Lo automático espera si le llegó cualquier mensaje de venta en estos días. */
  diasEntreMensajes: number;
  /** Si es `false`, el recordatorio espera que el dueño lo apruebe en Notificaciones. */
  automatico: boolean;
  /** Con marcas: {saludo}, {dias}, {patente}. */
  textoRecordatorio: string;
  /** Con marcas: {saludo}, {descuento}. */
  textoPromo: string;
};

/** Un mensaje de venta a un cliente. «recordatorio» y «recontacto» son del seguimiento. */
export type Contacto = { clienteId: string; tipo: "recordatorio" | "recontacto" | "promo" | "premium"; hora: number };
