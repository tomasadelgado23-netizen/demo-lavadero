/** Lo que cambia el estado del negocio. Cada grupo vive en `lib/acciones/`. */
export { cargarAuto, type DatosAuto, type ErroresAuto, type ResultadoCarga } from "./acciones/carga";
export { PRIMERO_SECADO, marcarListo } from "./acciones/listo";
export { pasarALavado } from "./lugares";
export { editarCupos, pasarASecado, type DatosCupos, type ErroresCupos, type ResultadoCupos } from "./etapas";
export { MAX_NEGOCIO, MAX_NOMBRE_LOCAL, editarAvisoListo, editarDiasCera, editarNegocio, nombrarLocal, type ResultadoMensajes } from "./acciones/ajustes-mensajes";
export { cobrar, deshacerCobro } from "./acciones/cobro";
export {
  MAX_NOMBRE_CATALOGO,
  crearAdicional,
  crearServicio,
  editarAdicional,
  editarServicio,
  moverAdicional,
  moverServicio,
  ofrecerAdicional,
  ofrecerServicio,
  type DatosAdicional,
  type DatosServicio,
  type ResultadoCatalogo,
} from "./acciones/catalogo";
export { corregirTelefono, nombrarCliente, pasarAuto, recibirPromos } from "./acciones/clientes";
export { anularGasto, cargarGasto, editarGasto, type DatosGasto, type ResultadoGasto } from "./acciones/gastos";
export { editarSueldo, pagarSueldo, type DatosSueldo, type ResultadoSueldo } from "./acciones/sueldos";
export { arquear, type DatosArqueo, type ResultadoArqueo } from "./acciones/arqueo";
export { cerrarDia, cerrarDiaDelSistema } from "./acciones/cierre";
export { ofrecerPremium } from "./acciones/premium";
export { avisarPromo, crearPromo, destinatariosDelLocal, mandarMensajeLibre, terminarPromo, type ResultadoPromo } from "./acciones/promos";
export { editarHorario, type CambioHorario, type DatosHorario, type ErroresHorario, type ResultadoHorario } from "./acciones/horario";
