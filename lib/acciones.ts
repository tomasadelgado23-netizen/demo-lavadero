/** Lo que cambia el estado de la demo. Cada grupo vive en `lib/acciones/`. */
export { cargarAuto, type DatosAuto, type ErroresAuto, type ResultadoCarga } from "./acciones/carga";
export { marcarListo } from "./acciones/listo";
export { MAX_NEGOCIO, editarAvisoListo, editarDiasCera, editarNegocio, type ResultadoMensajes } from "./acciones/ajustes-mensajes";
export { cobrar, deshacerCobro } from "./acciones/cobro";
export {
  MAX_NOMBRE_CATALOGO,
  crearAdicional,
  crearServicio,
  editarAdicional,
  editarServicio,
  ofrecerAdicional,
  ofrecerServicio,
  type DatosAdicional,
  type DatosServicio,
  type ResultadoCatalogo,
} from "./acciones/catalogo";
export { nombrarCliente, verTelefonoDe } from "./acciones/clientes";
export { anularGasto, cargarGasto, editarGasto, type DatosGasto, type ResultadoGasto } from "./acciones/gastos";
export { arquear, type DatosArqueo, type ResultadoArqueo } from "./acciones/arqueo";
export { adelantarDias, cerrarDia } from "./acciones/cierre";
export { ofrecerPremium } from "./acciones/premium";
export { avisarPromo, crearPromo, destinatariosDelLocal, mandarMensajeLibre, terminarPromo, type ResultadoPromo } from "./acciones/promos";
export { editarAgenda, type DatosAgenda, type ResultadoAgenda } from "./acciones/agenda";
export {
  cancelarReserva,
  deshacerCancelacion,
  reservarAMano,
  type ClienteDeLaReserva,
  type DatosReserva,
  type ErroresReserva,
  type ResultadoCancelar,
  type ResultadoReserva,
} from "./acciones/reservas";
