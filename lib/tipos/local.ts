import type { Arqueo, Catalogo, Cliente, Gasto, Lavado, LocalId } from "./basicos";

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
   * día y se vio si vino (si no vino, salió el aviso «noVino»). `llego`: el
   * lavado con el que llegó, cargado ese día en ese local (S2). `aMano`: la
   * cargó el encargado en Agenda, sin escribirle al cliente. `cancelada`: ya no
   * ocupa lugar ni sale como «No vino» (S11).
   */
  reserva?: { dia: number; minutos: number; revisada: boolean; llego?: string; aMano?: true; cancelada?: true };
  hora: number;
  resuelto: boolean;
};

/** Lo que el cliente ya dijo de una reserva a medio armar. El local es el del número al que escribió. */
export type ReservaParcial = {
  dia: number | null;
  /** Minutos desde las 0 hs. */
  minutos: number | null;
  /** Solo si el bot ofreció el otro local porque este estaba lleno: un «sí» reserva ahí (S2). */
  local?: LocalId;
};

/**
 * Horario y cupos de un local (S2). Turnos de 1 hora: «9:37» cae en el de las 9.
 * `cupo`: cuántos autos se lavan por turno, con reserva o sin ella.
 */
export type Agenda = {
  /** Horas enteras: abre a las `abre`, el último turno es el de `cierra - 1`. */
  abre: number;
  cierra: number;
  /** Días de la semana que no abre: 0 es domingo. */
  cerrados: number[];
  cupo: number;
};

/**
 * Lo de cada local: son dos lugares con dos WhatsApp (S32). Ajustes, promos y
 * toda la actividad con los clientes. Los clientes son de los dos: la misma
 * persona (el teléfono) puede ir a cualquiera.
 */
export type DatosLocal = {
  /** Los precios de hoy. Cada lavado guarda su importe: cambiar un precio no cambia el pasado. */
  catalogo: Catalogo;
  /** El aviso de auto listo, con marcas como {patente} y {negocio}. */
  avisoListo: string;
  /** A los cuántos días de un premium se avisa que venció la cera. */
  diasCera: number;
  /** Plazos y textos del seguimiento de los que no vuelven. Los cambia el dueño. */
  seguimiento: AjustesSeguimiento;
  /** Horario, días cerrados y autos por turno. */
  agenda: Agenda;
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
  /** El nombre del negocio, uno para los dos locales: arriba en la app y en los mensajes ({negocio}). */
  negocio: string;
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
  /** Con marcas: {saludo}, {dias}, {patente}, {negocio}. */
  textoRecordatorio: string;
  /** Con marcas: {saludo}, {descuento}, {negocio}. */
  textoPromo: string;
};

/** Un mensaje de venta a un cliente. «recordatorio» y «recontacto» son del seguimiento. */
export type Contacto = { clienteId: string; tipo: "recordatorio" | "recontacto" | "promo" | "premium"; hora: number };
