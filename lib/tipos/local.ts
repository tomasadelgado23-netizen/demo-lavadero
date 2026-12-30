import type { Arqueo, Catalogo, Cliente, Gasto, Lavado, LocalId } from "./basicos";

/**
 * «bot»: lo que sale solo por el WhatsApp del local (aviso de listo, promos,
 * recordatorios, el reporte de las 21). Nunca contesta a un cliente (S14).
 */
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
   * "baja": el cliente pidió la baja de promos y el encargado la da (S14). "premium": se le venció la cera y
   * conviene ofrecerle otro. "recordatorio": se pasó de su ritmo y el dueño
   * aprueba el recordatorio. "recontactar": sigue sin venir después del recordatorio.
   */
  tipo: "baja" | "premium" | "recordatorio" | "recontactar";
  texto: string;
  hora: number;
  resuelto: boolean;
};

/**
 * Cuándo atiende un local (S13): no hay turnos ni reservas. Lo dice «Traé tu
 * auto». Horas enteras.
 */
export type Horario = {
  abre: number;
  cierra: number;
  /** Días de la semana que no abre: 0 es domingo. */
  cerrados: number[];
};

/**
 * Lo de cada local: son dos lugares con dos WhatsApp (S32). Ajustes, promos y
 * toda la actividad con los clientes. Los clientes son de los dos: la misma
 * persona (el teléfono) puede ir a cualquiera.
 */
export type DatosLocal = {
  /** El nombre que le puso el dueño («Sucursal Alvear»). Sin dato: «Local N» (ver `nombreLocal`). */
  nombre?: string;
  /** Los precios de hoy. Cada lavado guarda su importe: cambiar un precio no cambia el pasado. */
  catalogo: Catalogo;
  /** El aviso de auto listo, con marcas como {patente} y {negocio}. */
  avisoListo: string;
  /** A los cuántos días de un premium se avisa que venció la cera. */
  diasCera: number;
  /** Plazos y textos del seguimiento de los que no vuelven. Los cambia el dueño. */
  seguimiento: AjustesSeguimiento;
  /** Cuándo atiende: lo dice «Traé tu auto». */
  horario: Horario;
  /** Cuántos autos se lavan a la vez (S13). Con todos ocupados, el que llega espera. */
  lugares: number;
  /** Cupos de secado y de detailing. Sin dato: 4 y 1. Lavando usa `lugares`. */
  cupos?: { secado: number; detailing: number };
  /** Cuánto tarda el secado, para estimar a qué hora queda listo cada auto. Sin dato: 15 (`MINUTOS_SECADO`). */
  minutosSecado?: number;
  /** Las promos que arma el dueño. Una por tipo. */
  promos: Promo[];
  /** Cada mensaje de venta que salió de este local: para no mandarle de todo y para medir si vuelve. */
  contactos: Contacto[];
  /** El chat de cada cliente con el WhatsApp de este local. */
  chats: Record<string, Mensaje[]>;
  avisos: Aviso[];
};

/** Quién entra: el dueño, quien hizo el sistema (puede lo mismo que el dueño), o el encargado de un local (su número). */
export type Rol = "dueno" | "desarrollador" | LocalId;

export type Estado = {
  /** El nombre del negocio, uno para los dos locales: arriba en la app y en los mensajes ({negocio}). */
  negocio: string;
  /** El reloj: hora de pared de Córdoba guardada como si fuera UTC. */
  ahora: number;
  secuencia: number;
  /** Las personas, de los dos locales. La baja y el descuento personal valen en los dos. */
  clientes: Cliente[];
  lavados: Lavado[];
  /**
   * Los lavados anulados (QA 23/12, S2), con su `anulado`. Quedan guardados, pero
   * fuera de `lavados`: así ninguna cola, caja, Finanzas ni resumen los cuenta.
   */
  anulados?: Lavado[];
  gastos: Gasto[];
  /** Uno por local y por día: volver a contar pisa el anterior. */
  arqueos: Arqueo[];
  /** Las cuentas donde entran las transferencias, para controlar cada una. */
  cuentas?: string[];
  /** El último día que cerró el servidor a las 21 (su inicio): cada día se cierra una sola vez (S5). */
  ultimoCierre?: number;
  /** Uno solo, con los dos locales: el dueño es uno. */
  chatDueno: Mensaje[];
  locales: Record<LocalId, DatosLocal>;
  /**
   * Acciones que el servidor aceptó pero ya no pudo volver a aplicar (por ejemplo,
   * después de un cambio de reglas). Siguen guardadas en `acciones`; acá quedan a
   * la vista del dueño. Solo las pone el servidor; el encargado no las recibe.
   */
  fallidas?: Fallida[];
};

export type Fallida = { id: string; seq: number; tipo: string; motivo: string };

/**
 * Una promo del armador. «Segundo auto»: otro auto del mismo cliente el mismo
 * día. «Cada N»: el lavado número N, 2N… del cliente. «Un día»: todo lo cargado
 * ese día (`dia` es el día a las 0).
 */
export type NuevaPromo =
  | { tipo: "segundoAuto"; descuento: number }
  | { tipo: "cadaN"; cada: number; descuento: number }
  | { tipo: "unDia"; dia: number; descuento: number };
/** `desde`: cuándo se activó (QA 23/12, S6); las guardadas antes no lo tienen. */
export type Promo = NuevaPromo & { id: string; desde?: number };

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
  /** Con marcas: {saludo}, {dias}, {patente}, {negocio}. */
  textoRecordatorio: string;
  /** Con marcas: {saludo}, {descuento}, {negocio}. */
  textoPromo: string;
};

/** Un mensaje de venta a un cliente. «recordatorio» y «recontacto» son del seguimiento. */
export type Contacto = { clienteId: string; tipo: "recordatorio" | "recontacto" | "promo" | "premium"; hora: number };
