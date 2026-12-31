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
  /**
   * Patentes, en el orden en que las trajo. Vacío solo en un cliente importado
   * de la planilla sin patente reconocible (S6, Q1): la patente se pide al cargar el auto.
   */
  autos: string[];
  /** Como lo anotaba el equipo en la planilla, «Ford Ka 953» (S6). Opcional. */
  modelo?: string;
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
  /** La fija, que sale en todas sus visitas: "sin siliconas". */
  nota: string | null;
};

/** Un servicio de un local. Si no se ofrece, no aparece al cargar, pero los lavados lo siguen nombrando. */
export type Servicio = {
  id: ServicioId;
  nombre: string;
  descripcion: string;
  precio: number;
  activo: boolean;
  /** Cuánto tarda en promedio el lavado, sin el secado. Sin dato: ver `minutosDeLavado`. */
  minutos?: number;
};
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
  /** Solo si el importe se escribió a mano al cargar (cola-y-carga, S4): el que había calculado la app, con la promo. */
  precioCalculado?: number;
  /** Cuándo llegó al local. */
  entro: number;
  /**
   * Los lugares son autos lavándose a la vez (S13). `esperando`: está en la
   * cola; entra solo cuando se libera un lugar, salvo con `colaManual`.
   * `empezo`: cuándo empezó a lavarse, solo si esperó (si no, es `entro`).
   * Libera su lugar recién al tocar «Listo» (S16).
   */
  esperando?: true;
  /** Cola manual (cola-y-carga, S1): en la cola hasta que se toque «Lavar». Sin la marca (los de antes), entra solo. */
  colaManual?: true;
  empezo?: number;
  /** Modelo del auto en texto libre («Mobi», «Gol»): el equipo los reconoce así. */
  modelo?: string;
  /** Lo que hay que saber en esta visita: «no tocar el baúl». La fija es la del cliente. */
  notaVisita?: string;
  /** Hora a la que el cliente lo quiere retirar. Obligatoria al cargar desde la hora de salida (S6); los de antes pueden no tenerla: sin hora va al final. */
  salida?: number;
  /** Minutos que va a tardar hasta estar listo, con el secado incluido, si se eligió al cargar. Reemplaza al promedio de su servicio (`tiemposDe`). */
  duracion?: number;
  /** «Espera en el local»: el cliente se queda esperando; su salida es la hora sugerida al cargar. */
  esperaEnLocal?: true;
  /** Cuándo pasó a secado: ahí libera su lugar de lavado y ocupa uno de secado. */
  secado?: number;
  /** Trabajo de detailing: va en su pestaña, puede quedarse días y tiene su propio cupo. */
  detailing?: true;
  /** Al tocar «Listo»: si se mandó el WhatsApp (false: el cliente esperaba en el local). */
  avisado?: boolean;
  /** `null` mientras está adentro. Solo lo listo factura. */
  listo: number | null;
  /**
   * `null` mientras no lo pagó: está "por cobrar". `cuenta`: a qué cuenta entró una transferencia.
   * `importeAntes`: el de antes de cobrar, si se cambió al cobrar; «Deshacer» vuelve a ese.
   */
  cobro: { medio: MedioId; hora: number; cuenta?: string; importeAntes?: number } | null;
  /**
   * Anulado (QA 23/12, S2): se cargó por error o el cliente se fue. No se borra:
   * pasa a `Estado.anulados` con la hora y el motivo, y sale de las colas, la caja y Finanzas.
   */
  anulado?: { hora: number; motivo?: string };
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
  /** Gasto del día (agua, gaseosas) o costo fijo (luz, alquiler). Sin dato: diario. */
  tipo?: TipoGasto;
  hora: number;
  /**
   * Solo en un sueldo pagado desde Caja (sueldos, S1). Va en la misma lista que los gastos
   * para que un equipo con la versión anterior lo descuente de la caja; los totales lo separan con `esSueldo`.
   */
  sueldo?: { empleado: string; pago: PagoSueldo; detalle?: string };
};

/** Qué se le paga a un empleado. */
export type PagoSueldo = "dia" | "semana" | "extra" | "adelanto";
/** Un sueldo es siempre de un local y se paga en efectivo o por transferencia. */
export type Sueldo = Gasto & Required<Pick<Gasto, "sueldo">> & { local: LocalId; medio: "efectivo" | "transferencia" };

export type TipoGasto = "diario" | "fijo";

/** Lo que el encargado contó en la caja. La diferencia se calcula. */
export type Arqueo = {
  local: LocalId;
  /** Pesos enteros, sin el fondo para dar cambio. */
  contado: number;
  nota: string | null;
  hora: number;
  /** El efectivo que tenía que haber al contar (QA total, S15): si después cambia, hay que volver a contar. Los conteos viejos no lo tienen. */
  esperado?: number;
};
