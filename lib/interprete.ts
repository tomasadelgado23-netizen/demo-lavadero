/**
 * Lo único que se lee de un mensaje del cliente (S14): si pide la baja de las
 * promos. Nadie le contesta solo; la baja la da el encargado desde Notificaciones.
 */
const normalizar = (texto: string) =>
  texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[¡!¿?,;.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const BAJA = /\b(baja|no me (manden|mandes|escriban|escribas)|dejen de)\b/;

export const pideBaja = (texto: string) => BAJA.test(normalizar(texto));
