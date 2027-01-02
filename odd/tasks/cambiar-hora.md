# Cambiar la hora de retiro de un vehículo ya cargado

Rama `tomas/cambiar-hora`. Lo ya aceptado se reaplica idéntico.

## Specs

S1 — «que la hora tambien sea editable». En la hoja del auto, al lado de la hora de retiro, «Cambiar hora»: abre el mismo campo de la carga (escribirla, las rápidas, «Puede estar …» y «Espera en el local») con la hora que tiene, «Guardar hora» y «Cancelar».
- Vale en espera, lavando y secado. No en detailing (no lleva hora), ni listo, cobrado o anulado.
- Al guardar, el auto se reordena en su columna y en «Por hora», y se recalcula si llega. La confirmación dice «AB123CD: ahora sale 18:00.».
- «Espera en el local» deja la hora sugerida para ese auto (lo que le falta, con el mismo margen que al cargar) y la marca; escribir una hora la saca.
- Sin hora, mal escrita o ya pasada: error en el campo, como al cargar. La pasada se mira solo en el formulario, nunca en `admitir`: con otro reloj o sin internet el servidor no la rechaza.
- La hora es del día de hoy, también para uno que quedó en espera de ayer.
- No cambia importe, servicio, notas ni la hora en que entró. Guardar sin cambiar nada no manda nada.
S2 — Comando nuevo `cambiarHora`, con forma, permiso (solo el local del auto), proyección, cola sin internet y nombre en los rechazos («la hora de AB123CD»). Sin migraciones.
S3 — La guía lo dice en una línea y sigue en dos páginas.

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1–S3 | worker | el commit de la función |
| T2 | todas | revisión nativa + navegador + PR | |

## Log

L1 — Tomás: «otra cosa que la hora tambien sea editable. A que se referira?». Se le explicó que lo más probable es la hora de retiro de un auto ya cargado, que hoy no se puede cambiar. Tomás: «Si dale».
L2 — T1: `npm run verificar` 138 archivos, 2035 tests. Conocido: la sugerencia usa el lugar que el auto tiene en la espera; si la hora nueva lo deja detrás de otro, puede quedar en rojo.
