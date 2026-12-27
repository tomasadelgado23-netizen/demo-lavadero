# Menos es más: rediseño de la app (26/12)

Pasar a la app el diseño elegido por Tomás en `design/menos-es-mas/` (Inicio A, «Por etapa» y «Por hora»). Rama local `tomas/menos-es-mas`; no se sube hasta que Tomás lo vea funcionando.

## Specs

S1 — Reglas para todas las pantallas (guía de Tomás, L1): sin texto que no haga falta para actuar; un término por concepto; cada dato una sola vez por pantalla; un solo label por campo, sin subtítulos (el error sí se muestra); sin separadores «·» ni «|»; sin mayúsculas sostenidas ni rótulos chicos arriba de los títulos; los menos bordes posibles y nunca uno dentro de otro; badge solo para la excepción; color solo con significado; sin íconos decorativos ni `IconSparkles`; un solo botón lleno por vista; botones con la acción exacta; toda la fila se toca, con flecha a la vista; se oculta lo que no aplica; nada salta al cargar, seleccionar o pasar el mouse (el peso de la letra no cambia al seleccionar); números con la letra del texto y `tabular-nums`, monoespaciada solo para texto de máquina. Lo útil pero secundario va en `title`.
S2 — Términos: «Cargar auto» (antes «Entra un auto»), «Listos» (antes «Para retirar»), «Avisos» (antes «Notificaciones»). También en mensajes de confirmación, guía del encargado (md y html) y tests.
S3 — Marco (`01-tablero-limpio.html`, `04-celular.html`): menú de texto, sin caja del local; el nombre del local arriba (para el dueño, abre «Cambiar de local»); abajo «Ajustes» y el nombre del usuario, que abre «Cambiar mi clave» y «Salir». En el celular, lo mismo detrás de «⋯» y la barra de abajo con íconos. La sección y la vista de Inicio quedan en la URL (`#caja`, `#inicio/hora`): recargar no las pierde.
S4 — Inicio (`01-tablero-limpio.html`): «Por etapa» y «Por hora». Cada columna, por hora de salida (sin hora, al final y por llegada); «Listos», el que espera hace más primero. Tarjeta: patente, la hora de salida sola y grande, modelo, servicio y un botón. Sin texto de estado: la hora va en ámbar si viene justo y en rojo si no llega (el significado, en `title` y para el lector de pantalla). Si no llega, botón de WhatsApp en esa tarjeta (el mensaje de demora de hoy). En «Listos», el importe en lugar de la hora, y el día si quedó de otro día. Se van la franja «Próximas salidas» y la barra de alerta. «Lleno» solo si no hay lugar; con el secado lleno, «A secado» no se puede tocar y dice por qué. «En cola» se oculta vacía sin que las otras columnas salten de ancho.
S5 — Detalle (`10-detalle-del-auto.html`): tocar la tarjeta o la fila abre la hoja al costado con patente, modelo y cliente, hora estimada, acción principal, WhatsApp, servicio, adicionales, nota, total, «Cambiar servicio», «Volver a …» y «Anular lavado» (confirma ahí mismo). Reemplaza a «⋯ Corregir». Sin hojas una sobre otra: los pasos cambian el contenido de la misma hoja.
S6 — «Listo» pregunta si se avisa («Listo y avisar», «Listo sin avisar») y «Cobrar» abre los medios (`11-cobrar.html`), en la misma hoja. Sin cuentas cargadas, sigue la confirmación de hoy.
S7 — Detailing (`12-detailing.html`), igual que Inicio, con los días que lleva.
S8 — Cargar auto (`05-cargar-auto.html`): los datos principales entran sin bajar en 1366x768. «Agregar adicional o nota» los despliega. Siguen todas las validaciones, la sugerencia «Puede estar», el reconocimiento de clientes y no perder lo escrito al cerrar.
S9 — Caja (`06-caja.html`): el efectivo en caja domina, con «Contar la caja»; Cobrado y Gastos al lado; se va «Facturado». «Falta cobrar» y «Movimientos» como en el diseño; «⋯» abre Deshacer, o Editar y Anular. El estado del conteo (falta contar, sobra, falta) sigue a la vista cuando hay que actuar. La hoja impresa no cambia.
S10 — Clientes (`07-clientes.html`), ficha (`14-cliente.html`), Seguimiento y Promos. Un solo «Guardar cambios» para nombre y WhatsApp.
S11 — Avisos (`13-avisos.html`): un renglón y sus botones; «Escribirle» sigue disponible en «No vuelve».
S12 — Finanzas (`08-finanzas.html`): ganancia, evolución por día (líneas rectas y puntos cuadrados; en el celular se lee), ingresos por medio y gastos por tipo. «Mandar resumen por WhatsApp» reemplaza a la tarjeta del resumen. Los números no cambian.
S13 — Ajustes (`09-ajustes.html`): servicios y adicionales como lista, se edita de a uno; Horario y Cupos se juntan en «Local». El resto de las pestañas, con S1.
S14 — Nada de la lógica cambia: ni comandos, ni reglas, ni la cola sin conexión, ni permisos. Siguen las pausas del doble toque y el foco del teclado. Sin desborde en 320, 360 y 390 px. Lo que se saca se borra, con su código y sus tests.

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1–S8, S14 | worker A | hecho |
| T2 | S1, S2, S9, S12, S14 | worker B | hecho |
| T3 | S1, S2, S10, S11, S13, S14 | worker C | hecho |
| T4 | todas: Chrome, revisión, guía | padre | hecho |

## Log

L1 — Tomás pegó una guía «ANTI SLOP UI» (resumida en S1, con sus reglas de diseño, comportamiento y consistencia) y pidió: «quiero que lo tengas en cuenta y me muestres que cambiarias de la app de lavaderos a ver como quedaria».
L2 — «me gusta el A, pero como hacemos con los horarios?» → orden por hora en cada columna y la vista «Por hora».
L3 — «si me gusta, hace las otras y mostramela antes de pushear y pr». Se agregaron los cuadros 10 a 14.
L4 — «si me gusta, lo UNICO que me hace ruido es el horario en INICIO como se ve nose». Se dibujaron tres formas (hora grande, a la izquierda, cuánto falta). Tomás: «El 1 pero el texto de no llega y eso sacalo».
L5 — Juntado y probado en Chrome 159 con una copia de la base (compu; celular en 320, 360 y 390 px sin desborde). Cambio sobre el dibujo: en la compu «En cola» queda siempre en su lugar, para que las tarjetas no se corran debajo del dedo.
L6 — Revisión independiente: sin bloqueantes. Arreglado: Ajustes ya no pisa lo que cambió otro equipo con el formulario abierto; la hoja y la pestaña del celular no vuelven solas a un paso viejo; «Cobrado» se toca y muestra cada medio y cuenta (antes, solo al pasar el mouse). Anotado: los menús usan `popover` (iPhone con iOS 17 o más nuevo).
