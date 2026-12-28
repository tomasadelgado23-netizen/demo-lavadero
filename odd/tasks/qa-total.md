# QA total del diseño nuevo (27/12)

Tres agentes probaron todas las funciones en Chrome real sobre `48a89ee`, cada uno con su copia de la base. Sin bloqueantes. Rama `tomas/qa-total`. Regla de siempre: nada nuevo se rechaza en el reductor; lo ya aceptado se reaplica igual.

## Specs

S1 — La nota del cliente no se borra al cargarle otro auto. Al reconocerlo por teléfono se trae su nota, como por patente; si no se tocó, la carga no la manda (`nota` sin definir la deja como está). Solo se borra si se la vacía a mano.
S2 — Cargar un auto no pisa el WhatsApp de un cliente con el de otro. Si la patente es de uno y el teléfono escrito es de otro, el formulario lo dice en el campo: «Ese WhatsApp ya es de Nora.» y no carga. Solo en el formulario.
S3 — En el celular, un doble toque en «Cargar auto» no cambia de pantalla ni borra la confirmación: la barra de abajo respeta la pausa de `lib/toques.ts`. Lo mismo después de cualquier acción que cierra una hoja.
S4 — Lo escrito en «Cargar auto» (Inicio y Detailing) no se pierde al ir a otra sección. Se vacía al cargar, al cambiar de local o al salir.
S5 — Un error corregido se va al corregirlo: WhatsApp y servicio, como patente, nombre y hora.
S6 — Con teclado, después de «A secado» el foco no se pierde en `body`.
S7 — Un auto que sigue adentro de otro día muestra la fecha de su hora de salida («del 26/12»).
S8 — No hay teléfonos «de ejemplo»: se saca la excepción de los 3541-555 (es una característica real de la zona).
S9 — «Guardando…» no corre la pantalla.
S10 — Con el secado lleno no se parten palabras en la tarjeta: el botón baja de renglón.
S11 — El detalle del auto no se corre de costado por debajo de 1024 px.
S12 — El aviso de un cambio rechazado dice de qué auto (o qué cosa) es; con varios, los nombra.
S13 — Un doble toque en Avisos o en Promos actúa una sola vez: `FilaAviso`, `PromosActivas`, `PanelPromos` y `PanelSeguimiento` usan `toques`. «Guardar cambios» y «Agregar» en el catálogo no abren otra fila.
S14 — Buscar clientes por patente trae solo esa patente: los dígitos se buscan como teléfono solo si el texto no tiene letras.
S15 — Si después de contar la caja cambia el efectivo que tiene que haber (deshacer un cobro, editar o anular un gasto), dice «Volvé a contar», no «Sobran». El conteo guarda lo que tenía que haber (campo opcional; los conteos viejos siguen con la regla de hoy).
S16 — «Mandar a 0 clientes» no se puede tocar.
S17 — Seguimiento: «Ya tienen la promo» solo para quienes la recibieron, y antes de mandar a los perdidos se ve a quiénes.
S18 — La oferta del premium dice los días configurados en el local, no siempre «dos meses».
S19 — Subir el cupo de detailing hace entrar al que espera, como en Lavando.
S20 — Seguimiento (Ajustes) no pisa lo que guardó otro equipo ni habilita «Guardar cambios» sin tocar nada (`useCampos`).
S21 — Dos equipos que guardan casi a la vez campos distintos del mismo servicio, adicional, horario, cupos o seguimiento no se pisan: cada comando manda solo los campos que cambiaron y el reductor completa con lo de ahora. Los comandos completos (viejos) siguen valiendo.
S22 — Al agregar un usuario, la clave temporal y los errores se ven donde se está, también en el celular.
S23 — No se muestran direcciones inventadas: se saca `DIRECCIONES` y su renglón de Ajustes.
S24 — Si la patente es de un cliente y el WhatsApp escrito es de otro, además de avisar se ofrece «Pasar el auto a Nora»: la patente queda en su ficha, vienen su nombre y su nota, y la carga sigue. Los lavados anteriores siguen siendo de quien los trajo. Comando nuevo `pasarAuto { patente, clienteId }`, para cualquier rol.
S25 — Se saca «Días que abre» de Ajustes → Local: se guardaba y no cambiaba nada. Los comandos y datos guardados con esos días se siguen leyendo.

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1–S12 | worker A | |
| T2 | S13–S23 | worker B | |
| T3 | todas: Chrome y revisión | padre | |

## Log

L1 — Tomás: «Manda un QA a probar TODO el lavadero, todas las funciones deben funcionar bien».
L2 — Revisión del código. Corregido: el cupo de detailing hace entrar al que espera solo con la marca `entran` (los comandos de antes se reaplican igual, si no podían perderse cobros); el faltante anotado al contar no desaparece del reporte ni de la hoja si después hubo movimientos; la nota escrita a mano se suma a la que el cliente ya tenía.
L3 — Se le ofreció a Tomás dejar el aviso solo o agregar «Cargar a nombre de Nora». Tomás: «dale la segunda». → S24.
L4 — Segunda vuelta en Chrome de S13–S23: bien, salvo contar sin internet (el conteo ahora lleva lo que decía la pantalla), la clave temporal tapada en el celular y un doble toque en «Quitar» cuenta. Corregidos.
L5 — Segunda vuelta del día a día: bien, salvo dobles toques sueltos («Cambiar servicio», la ✕ de una hoja) y «Guardando…» sobre el nombre del local en el celular. Se cambió la protección botón por botón por una sola para toda la app (`frenarDobleToque`).
L6 — Prueba final del día a día y S24: bien; dobles toques al abrir un cliente y al elegir local. Regla general: el segundo toque en el mismo lugar que da en otro botón se ignora (`crearFreno`).
L7 — Tomás: «si mergea, y sacalo a los dias que abre» → S25.
