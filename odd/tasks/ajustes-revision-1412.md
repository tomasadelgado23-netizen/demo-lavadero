# Ajustes de la revisión del 14/12

Spec de Tomás (`~/Downloads/lavadero-ajustes-2026-12-15.md`), copiado tal cual en `## Specs`. PRs encadenados, uno por módulo, precedidos por un PR que parte los archivos de más de 150 líneas. No mergear ni deployar.

## Specs

Encabezado del spec, textual:

# SPEC · demo-lavadero · Ajustes de la revisión del 14/12

Repo: `tomasadelgado23-netizen/demo-lavadero`. Rama `tomas/ajustes-revision-1412`, un PR por módulo, tests en verde, archivos < 150 líneas, commits en español en presente. Datos siempre ficticios. No mergear ni deployar.

Origen: notas de Tomás del 14/12 (22:48 a 23:13) en el grupo COCONUT, con capturas, más la revisión de Eze de ese día.


### S1 — Alta del auto: el nombre es dato principal (módulo Carga / Clientes)
**Hoy:** el alta rápida no pide nombre, así que el cliente figura solo con el teléfono.
**Cambio:**
- El nombre del cliente es un campo principal, junto a la patente y el teléfono. No va como opcional ni detrás de "más opciones".
- Es obligatorio para clientes nuevos. Si el teléfono ya existe, se precarga el nombre guardado.
- La patente tiene que frenar la carga si no tiene un formato válido: AAA000 (vieja) o AA000AA (Mercosur). Hoy acepta "Q 7", "AB 1" o "1234567" y solo muestra un aviso.

**Terminado cuando:** no se puede guardar un auto de un cliente nuevo sin nombre ni con una patente inválida, y hay tests de las dos validaciones.

### S2 — Cupos (módulo Carga / Reservas)
**Nota de Tomás:** "VER TEMA CUPOS".
**Cambio:** revisar cómo se manejan los cupos por local y por turno, y proponerlo antes de implementar:
- qué pasa cuando un local está lleno
- si la reserva descuenta cupo
- qué ve el operador
Sospecha a revisar: una reserva para el 19/12 seguía "pendiente" el 29/12 sin ningún aviso.

**Terminado cuando:** hay una propuesta corta en `odd/tasks/cupos.md`. Se implementa después del OK de Tomás.

### S3 — Botón «Listo» en verde (módulo Lavado)
**Hoy:** el botón «Listo» es amarillo.
**Cambio:** pasarlo a verde, con un token de color del sistema de diseño y no un hex suelto. Tiene que mantener un contraste AA.

**Terminado cuando:** el botón está en verde en escritorio y en celular.

### S4 — «Avisados hoy» con otro nombre (módulo Lavado / Inicio)
**Hoy:** la sección se llama «Avisados hoy (15)», con la patente, el servicio, el monto y "avisado 17:32".
**Cambio:** que no diga "Avisados hoy". Decirlo desde lo que le importa al dueño, por ejemplo «Listos, esperando al cliente» o «Para retirar». Ajustar también "avisado 17:32" a "listo 17:32 · avisado".
Si el auto ya pagó o ya se retiró, que salga de esa lista.

**Terminado cuando:** el texto nuevo aparece en todas las pantallas y en los tests, y `rg -i "avisados hoy"` no devuelve nada.

### S5 — Caja: «Por cobrar» primero y más cómodo (módulo Caja)
**Hoy:** las pestañas son Resumen · Por cobrar · Gastos · Contar la caja, y cada auto tiene 4 botones grandes (Efectivo, Transferencia, Crédito, Débito).
**Cambio:**
- «Por cobrar» es la primera pestaña y la que se abre por defecto, porque se cobra todo el día.
- Cada fila es más compacta: la patente, el monto y el servicio en una línea, y cobrar con un toque. Proponé uno de estos dos:
  - (a) los medios de pago como chips chicos en la misma fila
  - (b) un botón «Cobrar» que abre los 4 medios
  Que se vea bien en celular a 360 px.
- Ordenar del más viejo al más nuevo, por hora de listo.
- En el título, mostrar también el total pendiente en pesos, además de la cantidad.

**Terminado cuando:** «Por cobrar» se abre primero, cobrar un auto lleva como máximo 2 toques y entran al menos 4 autos en pantalla en celular.

### S6 — Caja: revisar la lógica (módulo Caja / Resumen de las 21)
**Nota de Tomás:** "La caja revisar".
**Cambio:** auditar que los números de Caja y del resumen sean coherentes entre sí y con Finanzas, y corregir lo que no cierre. En el ejemplo del 14/12 hay que revisar:
- que «Por cobrar» aparezca dentro de *Caja*, cuando no es plata que entró
- que «Efectivo en caja» sea el efectivo menos los gastos pagados en efectivo
- que «Contado / sobran / faltan» esté bien calculado
- que «Pagado desde cuentas» no reste del efectivo
- que el texto «Local 2 todavía no contó la caja» salga solo cuando corresponde
- que los autos que seguían lavando a las 21 no queden como "listo 17:46" (lo vio Eze)

**Terminado cuando:** hay tests con un día armado a mano (varios medios de pago, gastos en efectivo y desde cuentas, un faltante y un sobrante) que verifican cada número del resumen.

### S7 — El resumen de las 21 es muy largo (módulo Resumen)
**Nota de Tomás:** "revisar ese mensaje largo".
**Cambio:** acortarlo para leerlo en el celular de un vistazo:
- Primero el total del día de los dos locales (monto, autos y la variación contra el mismo día de la semana pasada).
- Después una línea por local.
- Caja resumida en una línea por local: efectivo en caja y diferencia del conteo, si la hay.
- El detalle por medio de pago y los gastos van solo si hay algo raro (faltante, local sin contar), o con un "ver detalle" en la app.
- Que entre en una pantalla de celular sin scrollear.

**Terminado cuando:** con el mismo día de ejemplo, el mensaje tiene como mucho unas 12 líneas y mantiene el total, los locales y las alertas.

### S8 — Emoji roto en el aviso de auto listo (módulo Mensajes)
**Hoy:** el mensaje que llega por WhatsApp dice "¡Hola, Ezequiel! � Tu auto ... ya está listo." El emoji llega roto.
**Cambio:** corregir cómo se codifica el texto en el link `wa.me` / "Enviar por WhatsApp" (`encodeURIComponent` sobre el texto completo, sin cortar pares sustitutos y sin doble codificación). Revisar todos los mensajes con emoji: listo, promo y no vuelve.
De paso, "Pasalo a buscar por Lavadero, Local 1" suena raro. Usar el nombre del negocio de la configuración y no el genérico "Lavadero".

**Terminado cuando:** hay un test que arma el link con emoji y lo decodifica igual al original, y el mensaje llega bien a un WhatsApp de prueba.

### S9 — Conversaciones: revisar la lógica (módulo Conversaciones)
**Nota de Tomás:** "REVISAR LÓGICA DE CONVERSACIONES".
**Hoy:** todos los chats muestran solo el primer mensaje de "no vuelve", a la misma hora (11:00), y las respuestas simuladas son chips.
**Cambio:**
- Cada conversación tiene que reflejar lo que pasó con ese cliente: aviso de listo, promo, no vuelve y lo que contestó, en orden y con horas creíbles. No todos a las 11:00.
- La respuesta del cliente tiene que disparar una acción coherente del bot. Por ejemplo, "Sábado a la mañana en el local 2" crea o propone una reserva y respeta los cupos (punto 2). "BAJA" lo saca de promos.
- La lista se ordena por último mensaje y marca los que esperan respuesta.
- "Promo enviada por WhatsApp" no puede decir que se mandó algo si en la demo no se manda.

**Terminado cuando:** con el seed de la demo, al menos 3 conversaciones distintas (reserva, consulta y baja) tienen un flujo completo y testeado.

---

### S10 — También de la revisión de Eze (14/12)
- **Notificaciones «No vuelve»:** los días tienen que calcularse en el momento, igual que en Clientes > Seguimiento. Hoy, al avanzar 15 días, sigue diciendo "hace 50 días".
- **Contador de Seguimiento:** la pestaña dice 8 y la lista muestra 6. Tienen que coincidir.
- **Promo activa:** el formulario tiene que explicar por qué cambió el total.

### Fuera de alcance
- La tarjeta COCONUT que está en el chat, porque no es del lavadero.
- La performance (SSR de la demo, fuentes, paginación de Clientes) va en otro PR.

### S11 — Agenda de la semana (pedido posterior al spec)

Tomás: «Genial, que opinas de hacer un calendario?», «cada local separado, si vista de semana esta bien», «El A, pero remodelalo algo no me convence», «el A, pero necesito que se vea mejor mas prolijo» y, sobre la A rehecha, «Si la A». Especificación visual: `design/agenda-semana/01-tablero-con-panel.html`. Sección «Agenda», segunda en el menú después de Mostrador (en el celular Finanzas sale de la barra de abajo); semana del local elegido con la ocupación de cada turno; al tocar un turno, quién viene y «Cancelar»; «Reservar a mano» respetando el cupo; ni reservar ni cancelar le avisan al cliente por WhatsApp; el sobrecupo se muestra y avisa al cargar un auto en un turno lleno.

### S12 — Rediseño del Mostrador

Tomás, con captura del Mostrador (formulario «Entra un auto», Lavando, Para retirar, Agenda de hoy): «me gusto la agenda pero ahora quiero que cambies esto, un rediseño. dame opciones». Opciones en `design/mostrador/`.

### S13 — Sin agenda: cupo de autos lavándose a la vez

Tomás: «Sacar agenda porq no hacen por turno, solo mantener los cupos. ejemplo botoncito de ya se termina para que se libere cupos». Decidido: el bot «No reserva: dice el horario y que venga»; con el local lleno, el auto «Queda en «Esperando»» y pasa a Lavando cuando se libera un lugar; «Ya se termina» «Libera el lugar, sigue en Lavando» (después se toca «Listo» como siempre); Mostrador: «2 · Tablero del día» (`design/mostrador/02-tablero-del-dia.html`). Se van la sección Agenda, «Agenda de hoy», los turnos de 1 hora, las reservas (del bot y a mano) y «No vino a su reserva». Queda el horario de cada local (el bot lo usa) y el cupo pasa a ser autos lavándose a la vez por local. Esto deja sin efecto S2 (cupos por turno) y S11 (agenda).

### S14 — WhatsApp solo para promos: el bot no contesta

Tomás: «sisis, pero solo PROMOS nomas, enfocate en la demo para eso, no con lo del asistente se entiende?? no va  aresponder el bot». Decidido: el aviso de auto listo «Sí, queda»; si un cliente contesta, «Se ve la respuesta, nadie contesta» (queda en Conversaciones marcada para el encargado); BAJA: «Lo da de baja el encargado»; recordatorios de los que no vuelven y resumen de las 21 al dueño: «Quedan los dos». El asistente que contesta (consultas, saludo, gracias, pase a persona) queda como agregado a futuro, fuera de la demo.

### S15 — Orden del menú

Tomás: «Otro cambio: mostrador, caja, clientes, notiifcaciones, finanzas. asi va el orden la side bar». Ajustes sigue al pie.

### S16 — Sin «Ya se termina»

Tomás, con captura del cartel «● Ya se termina»: «saca el ya se termina ese, no tiene mucha logica». Elegido: «Todo, botón incluido». El lugar se libera recién con «Listo»; el que espera entra en ese momento. Deja sin efecto la parte de S13 que pedía «Ya se termina».

### S17 — Caja sin textos explicativos

Tomás, con capturas de Caja: «estos 2 textos explicativos sacalos» («El más viejo arriba. Tocá «Cobrar» y cómo pagó.» y «Todo lo terminado hoy ya está cobrado.») y «ese tambien» («¿Tocaste el medio equivocado? Deshacé y volvé a cobrar.» bajo «Cobrados hoy»).

### S18 — Finanzas sin «Clientes que no vuelven»

Tomás, con captura del bloque «Clientes que no vuelven» de Finanzas («Hoy hay 1 cliente para recontactar.» / «En los últimos 30 días, de 5 recontactados volvieron 2 y facturaron $72.000.»): «sacar».

### S19 — Caja sin comparar con la semana pasada

Tomás, con captura de la tarjeta «Facturado» («+4% vs el martes pasado»): «que en caja no compare con la semana pasada».

### S20 — «Inicio» en el menú

Tomás: «la palabra mostrador del side bar cambiala por INICIO». En el menú (computadora y celular) dice «Inicio»; la pantalla sigue siendo el tablero del día.

### S21 — «Resumen de las 21» de otra manera

Tomás, con captura de Finanzas → «Resumen de las 21» (burbuja de chat a la izquierda, botón «Mandármelo por WhatsApp» a la derecha): «esto de otra manera». Aclaró: «Cómo se ve en Finanzas» (el texto del mensaje no cambia). Opciones en `design/resumen-21/`.

### S22 — Sin Conversaciones y sin barras de desplazamiento a la vista

Tomás: «sacar conversaciones» y, con captura de una barra de desplazamiento con flechas (▲ ● ▼): «sacar eso de la imagen». Se va la pestaña Conversaciones y todo lo que lleva a ella («Ver conversación», «Ver chat», «Contestar», respuestas simuladas). Notificaciones queda con los avisos (incluido «Pidió la baja de promos»). Las zonas que se desplazan por dentro siguen desplazándose, pero sin barra visible.

### S23 — Rediseño de Caja

Tomás, con captura de Caja (pestañas Por cobrar · Resumen · Gastos · Contar la caja; lista Por cobrar y «Cobrados hoy» con «Deshacer»): «estamos pensando un rediseño de caja, no nos convence mucho dame 3 opciones de artifcat». Opciones en `design/caja/`.

### S24 — Retoques de la skill unslop-anything

Tomás pidió probar la skill `erkamyaman/unslop-anything` en una copia («descarga esta skill y utilizala en la demo y dame en artifact sin pushear ni commitear nada quiero ver si realmente cambia algo»). Resultado: caso liviano, 20 → 22 de 24, comparación en `design/unslop/`. Con el cliente adentro: «el cliente entro!!! asique fijate de hacer eso que me habias dicho que te dio la skill». Se pasan a la demo los cuatro retoques (títulos en el mismo lugar y con un solo estilo, «Dar de baja» sin ámbar, botones de Notificaciones asociados a su aviso para lector de pantalla) y Ajustes alineado como el resto.

## Tasks

| ID | Specs | Ruta | Estado | Evidencia | Qué |
|---|---|---|---|---|---|
| T0 | encabezado («archivos < 150 líneas») | worker | [x] | 0d5da43: 334 tests antes y después, mismo CSS | Partir los archivos de más de 150 líneas sin cambiar comportamiento; PR base `tomas/ajustes-revision-1412` |
| T1 | S1, S3 | worker | [x] | RED 20/27 → GREEN 27/27 (`carga-validaciones.test.ts`); 363 tests; contraste «Listo» 8,31:1 | Carga: nombre principal y obligatorio, patente AAA000/AA000AA bloquea; «Listo» verde |
| T2 | S4 | worker | [x] | RED 5/5 → GREEN 5/5 (`para-retirar.test.ts`); 366 tests; `rg -i "avisados hoy"` vacío fuera de odd/ | «Para retirar», «listo 17:32 · avisado», sale si pagó o se retiró |
| T3 | S5, S6, S7 | worker | [x] | RED 14/18 → GREEN 18/18; 385 tests; resumen de las 21 en 10-11 líneas | Caja: Por cobrar primero con botón «Cobrar», auditoría con día armado, resumen de las 21 corto |
| T4 | S8 | worker | [x] | RED 18 → GREEN 405; causa: la redirección de wa.me cambia los emoji por «�»; ahora api.whatsapp.com/send. Falta la prueba en un teléfono real | Emoji en wa.me y nombre del negocio en los mensajes |
| T5 | S9 | worker | [x] | RED 17/22 → GREEN; 460 tests; flujos reserva (Paula), consulta (Vanina) y baja (Lucía) | Conversaciones con historia creíble, acciones del bot, orden y «esperan respuesta» |
| T6 | S2 | worker | [x] | ebb96f8: `odd/tasks/cupos.md` con decisiones | Propuesta de cupos en `odd/tasks/cupos.md` (sin implementar) |
| T8 | S2 | worker | [x] | RED 22/22 → GREEN; junto con T4: 427 tests, build ok; clave v16; «Traé tu auto» usa el horario de la agenda | Implementar cupos como quedó en `odd/tasks/cupos.md` |
| T9 | detalles L10 | worker | [x] | RED 18/23 → GREEN; 488 tests; 4 filas a 360×640; sin «Sobrecupo» tras pasar días | 4 «Cobrar» a 360×640; nombres de servicio sin cortar en celular; sin sobrecupo al pasar días; el bot contesta consultas comunes |
| T10 | S11 | worker | [x] | RED 19/19 + módulo inexistente → GREEN 29/29; 517 tests; entra en 1366×650 sin scroll | Agenda de la semana según el artboard A |
| T11 | S12 | worker | [x] | 3 opciones en `design/mostrador/`; elegida la 2 | Rediseño del Mostrador: opciones y, elegida una, implementarla |
| T12 | S13 | worker | [x] | 495 tests; navegador: 4.º auto a Esperando, «Ya se termina» lo hace entrar, el bot contesta horario sin reservar | Sacar agenda, turnos y reservas; cupo = autos lavándose a la vez; «Esperando»; «Ya se termina»; el bot no reserva |
| T13 | S12, S13 | worker | [x] | 495 tests; navegador a 1366×650, 360×740 y 360×640: hoja con «Seguir con…», Esperando → Lavando → Para retirar, Cobrar con Deshacer | Mostrador «Tablero del día» (opción 2) sobre el modelo nuevo |
| T14 | S14 | worker | [x] | RED 29/32 → GREEN; navegador: respuestas esperan al encargado, BAJA → «Dar de baja» | El bot no contesta: respuestas visibles para el encargado; BAJA la marca el encargado |
| T15 | S15 | inline | [x] | Menú verificado en :3001 | Orden del menú: Mostrador, Caja, Clientes, Notificaciones, Finanzas |
| T16 | S16 | worker | [x] | RED 2/4 → GREEN; 429 tests; navegador: solo «Listo» libera y hace entrar al que espera | Sacar «Ya se termina» (estado, acción, botón, textos y tests) |
| T17 | S17 | inline | [x] | Sacados en `components/PorCobrar.tsx` y `components/CobradosHoy.tsx`; se verifica con el build de T16 | Caja sin los 3 textos explicativos |
| T18 | S18 | inline | [x] | Sacado de `FinanzasSecciones.tsx`; build sin los textos | Sacar «Clientes que no vuelven» de Finanzas |
| T19 | S19 | inline | [x] | 429 tests, lint y build ok | Caja sin la comparación con la semana pasada |
| T20 | S20 | inline | [x] | 429 tests, lint y build ok | «Mostrador» → «Inicio» en el menú |
| T21 | S21 | worker | [x] | RED → GREEN 10/10; 435 tests; las dos vistas y el mensaje salen de `numerosDelResumen` | Opciones para mostrar el resumen de las 21 en Finanzas; implementar la elegida |
| T22 | S22 | worker | [x] | RED 9/9 → GREEN; 425 tests; sin «Conversaciones» en ninguna pantalla; barras ocultas y los carriles siguen desplazándose | Sacar Conversaciones y ocultar las barras de desplazamiento internas |
| T23 | S23 | worker | [x] | RED 20/20 → GREEN; 455 tests; navegador: cobrar, gasto, gasto conjunto, contar con diferencia, «Volvé a contar» | Rediseño de Caja: 3 opciones y, elegida una, implementarla |
| T24 | S24 | inline | [x] | 455 tests, tsc, lint y build ok | Pasar los retoques de unslop a la demo y alinear Ajustes |
| T7 | S10 | worker | [x] | 10 tests en `lib/revision-eze.test.ts`, los tres puntos pasan | Verificar con tests lo de Eze (ya arreglado en PR #3) |

## Log

- **L1 (2026-12-15)** — Tomás: «fijate en descargas hice un spec de todo arranca con eso» (antes: «te voy a pasar algunos cambios que tenemos con ezequiel en la reunion de recien», «que sea verde» sobre «Listo», «NOMBRE Q NO SEA OPCION, QUE FORME PARTE DE LOS DATOS PRINCIPALES»).
- **L2 (2026-12-15)** — Decisiones de Tomás: PRs «PRs encadenados»; 150 líneas «Todos, en un PR aparte primero»; §5 «(b) Botón «Cobrar» que abre los 4»; §4 «Para retirar». Ya hecho antes de este spec: S6 «listo 17:46» y la reserva del 19/12 (PR #7); lo de Eze (PR #3); «Pagado desde cuentas» ahora es «Pagado sin efectivo» (T49). El «Listo» verde y el nombre quedaron en un stash para T1. Engram no disponible (runtime incompatible): sin espejo en memoria.
- **L3 (2026-12-15)** — Tomás, sobre cupos: «es 1 hora, para el demo esta bien. el que llega sin reserva cuenta CUPO (disponibilidad de los que lavan). se libera si no viene. si se llena el bot ofrece otro local, de todas maneras recorda que es la DEMO, concentrate en mostrar que sea funcional para venderla y que le sirva». Decisiones en `odd/tasks/cupos.md`; nueva T8.
- **L4 (2026-12-15)** — Tomás, sobre T0 en :3001: «si, segui». Commit 0d5da43 (T0) y ebb96f8 (cupos).
- **L5 (2026-12-15)** — T1 y T2 revisados con Tomás en :3001: «si me parece bien». Decisiones confirmadas: nombre obligatorio también para clientes sin nombre; cambiar el nombre precargado lo cambia en su ficha; patentes de moto rechazadas (solo AAA000 y AA000AA); sin «Se lo llevó»: sale de «Para retirar» al cobrar. Corregido antes del commit: Patente y WhatsApp desalineados cuando aparece «Ya es cliente» (`content-start` en `Renglon`). Risk: none (datos de demo; los tests cubren las validaciones).
- **L6 (2026-12-15)** — T3 revisado con Tomás en :3001: «si esta bien, alcance sin detalle». Confirmado: «todavía no contó la caja» solo desde las 21 y si el local movió efectivo; un sobrante solo no lleva detalle. Queda: a 360×640 el cuarto «Cobrar» queda bajo el menú (a 360×740 entran los 4, como pide S5). Risk: none (texto y pantalla; los números ya cerraban y ahora están probados con un día armado).
- **L7 (2026-12-15)** — Tomás: «evalua si podes hacer algo simultaneo de eso que falta». En paralelo: T4 en el repo, T8 y T7 en worktrees aparte. Después, con T4 y T8 revisados en :3001 y :3003: «OK todo, segui». Risk: none.
- **L8 (2026-12-15)** — T5 revisado con Tomás en :3001. Decisiones: si el cliente nombra un local, la reserva va ahí: «En Local 2, el que nombró» (cambia la regla de S32 de demo-lavadero, que reservaba siempre en el local al que escribió). Publicar: «Subir, abrir PRs y mergear» (deja sin efecto el «No mergear ni deployar» del encabezado). Para no disparar permisos: sin `rm -rf`, `git branch -D` ni `worktree remove --force`. Risk: none.
- **L9 (2026-12-15)** — PRs #8 a #15 encadenados, mergeados en orden a `main` (357283a) con los checks de Vercel en verde en cada uno; deploy ok. Verificado en https://demo-lavadero.vercel.app con sesión limpia en Local 2: Mostrador con «Nombre», «Para retirar» y «Agenda de hoy»; sin «Avisados hoy». Pendiente manual de Tomás: que el 🚗 llegue bien a un WhatsApp real (S8).
- **L10 (2026-12-15)** — Tomás: «si arregla los detalles e indicame que BOT responde y como funciona el BOT, y si consulta sobre la implementacion del mismo lo hariamos con KAPSO q es como nos venimos manejando cierto?». Detalles: cuarto «Cobrar» bajo el menú a 360×640, nombres de servicio cortados en celular, consultas que el bot pasa al encargado, «Sobrecupo» al pasar días. Kapso: sí, es el plan del piloto (`interno/plan-piloto-whatsapp.md`, `CLAUDE.md`). Nueva T9.
- **L11 (2026-12-15)** — T9 revisado con Tomás en :3001 (se veía como celular porque el panel del navegador mide menos de 1024 px). Tomás: «si» a commitear, abrir PR y mergear. Lo que el bot no resuelve bien sin IA: «¿A qué hora puedo ir mañana?» lo toma como horario; dos preguntas en un mensaje a veces contestan una. Risk: none.
- **L12 (2026-12-15)** — PR #16 (T9) mergeado a `main` (0ac819d), verificado en producción: el bot contestó «Premium, $58.000: …». Tomás: «Genial, que opinas de hacer un calendario?». Propuesta: agenda de semana por local, con detalle del turno, cancelar y «Reservar a mano»; sin vista de mes ni arrastrar. Tomás: «cada local separado, si vista de semana esta bien. Utiliza las skills pertinentes del proyecto y haceme 3 opciones». Sincronizado design/system.md con su OK; 3 opciones en `design/agenda-semana/`.
- **L13 (2026-12-15)** — Diseño `design/agenda-semana/`: `01-tablero-con-panel.html` (A, tablero de la semana con panel al costado), `02-tarjetas-con-nombres.html` (B, tarjetas con nombres a la vista y cajón lateral), `03-franja-y-dia.html` (C, franja de ocupación de la semana y el día abajo). Cada una con vista de celular 360 dentro del artboard. Falta que Tomás elija.
- **L14 (2026-12-15)** — Tomás eligió: «El A, pero remodelalo algo no me convence» y «el A, pero necesito que se vea mejor mas prolijo». Decisiones: reservar a mano y cancelar no avisan por WhatsApp («Ninguno»); «Agenda» va «Segunda, después de Mostrador» (en el celular Finanzas sale de la barra de abajo); sobrecupo: «Mostrarlo y avisar». Se rehace `01-tablero-con-panel.html` más prolijo; B y C quedan como alternativas.
- **L15 (2026-12-15)** — Opción A rehecha (encabezados centrados sobre su columna, una lectura por casilla, sin ámbar en la grilla, panel parejo). Tomás: «Si la A». Elegida `design/agenda-semana/01-tablero-con-panel.html`; `02-tarjetas-con-nombres.html` y `03-franja-y-dia.html` quedan como alternativas. Nuevo S11 y T10; handoff de diseño iniciado.
- **L16 (2026-12-15)** — T10 revisado con Tomás en :3001: «me gusto la agenda». Decisiones del worker que quedan: reserva a mano para cualquier cliente del negocio; el turno en curso se puede reservar; cancelar pide confirmar y deja «Deshacer»; en el celular Finanzas pasa a un ícono arriba; cargar un auto en un turno lleno avisa «Este turno ya está completo: queda en sobrecupo.». Queda abierto: un cliente nuevo creado solo por una reserva a mano no aparece en Clientes; la semana futura de ejemplo está casi toda en «3 libres». Risk: none. Después, con captura del Mostrador: «me gusto la agenda pero ahora quiero que cambies esto, un rediseño. dame opciones» (S12).
- **L17 (2026-12-15)** — Tomás: «si publicalo». PR #17 (T10, agenda) mergeado a `main` (04c2cfa), verificado en producción: Local 2 → Agenda muestra la semana del 14 al 19/12 y «Reservar a mano». Diseño del Mostrador (S12): `design/mostrador/01-carga-rapida-arriba.html` (formulario horizontal arriba y tres columnas abajo), `02-tablero-del-dia.html` (carriles Esperan → Lavando → Para retirar, formulario en hoja lateral), `03-dos-tiempos.html` (formulario a la izquierda y una lista «Ahora» por hora). Las tres suman «Cobrar» desde el Mostrador como comportamiento nuevo. Falta que Tomás elija.
- **L18 (2026-12-15)** — Tomás: «Sacar agenda porq no hacen por turno, solo mantener los cupos. ejemplo botoncito de ya se termina para que se libere cupos». Respuestas: bot «No reserva: dice el horario y que venga»; lleno → «Queda en «Esperando»»; «Ya se termina» → «Libera el lugar, sigue en Lavando»; Mostrador «2 · Tablero del día». Nuevo S13, T12 y T13. La agenda publicada en PR #17 se retira.
- **L19 (2026-12-15)** — T12 y T13 revisados con Tomás en :3001: «si esta bien». Confirmado: sin «Pasar a lavando» (el que espera entra solo), «Cobrar» gris en el Mostrador, sin tarjetas de reservas ni tira de turnos. Un solo commit: T12 y T13 comparten archivos del Mostrador. Risk: none (demo; se retira la agenda publicada en PR #17 a pedido de Tomás).
- **L20 (2026-12-15)** — PR #18 (T12, T13) mergeado a `main` (f287109) con Vercel en verde. Verificado en https://demo-lavadero.vercel.app con sesión limpia en Local 1: «Hoy en Local 1 · 2 de 3 lugares ocupados», carriles Esperando / Lavando / Para retirar con «Ya se termina», «Listo» y «Cobrar»; el menú ya no tiene «Agenda».
- **L21 (2026-12-15)** — Tomás, sobre el asistente: «te consulto el asistente que tal?? porq eso es un agregado extra a futuruo». Después: «sisis, pero solo PROMOS nomas, enfocate en la demo para eso, no con lo del asistente se entiende?? no va  aresponder el bot». Respuestas: aviso de listo «Sí, queda»; respuestas «Se ve la respuesta, nadie contesta»; BAJA «Lo da de baja el encargado»; recordatorios y resumen «Quedan los dos». Nuevo S14 y T14. Antes, a pedido de Tomás: push de `tomas/registro-mostrador` (3907811) antes de migrar de Mac.
- **L22 (2026-12-15)** — Tomás, desde la reunión: «Otro cambio: mostrador, caja, clientes, notiifcaciones, finanzas. asi va el orden la side bar (yo te voy pasando porq estoy en reunion y vos lo vas mandando)». S15 y T15, hecho inline en `components/Lateral.tsx` (la barra del celular usa la misma lista). Se publica junto con T14.
- **L23 (2026-12-15)** — Tomás, con captura de «● Ya se termina»: «saca el ya se termina ese, no tiene mucha logica». A la pregunta: «Todo, botón incluido». Nuevo S16 y T16. T14 (sin bot) y T15 (menú) están listos sin commitear en `tomas/solo-promos`.
- **L24 (2026-12-15)** — Tomás, con capturas: «estos 2 textos explicativos sacalos» y «ese tambien». S17 y T17, hecho inline. Con «Por cobrar» vacío ya no se muestra ningún texto: el título dice «(0)».
- **L25 (2026-12-15)** — Tomás, con captura de Finanzas: «sacar» («Clientes que no vuelven»). S18 y T18, inline. Queda la línea de recontactar del resumen de las 21 (no la pidió sacar).
- **L26 (2026-12-15)** — Tomás: «que en caja no compare con la semana pasada» (captura de «+4% vs el martes pasado»). S19 y T19, inline en `components/CierreDelDia.tsx`: se van el «contra el martes pasado a la misma hora» del subtítulo y las variaciones de «Facturado» y «Autos lavados». El resumen de las 21 conserva su «vs el martes pasado» (no se pidió).
- **L27 (2026-12-15)** — Tomás: «la palabra mostrador del side bar cambiala por INICIO ç». S20 y T20, inline en `components/Lateral.tsx` (la barra del celular usa la misma lista). Escrito «Inicio», como el resto del menú.
- **L28 (2026-12-15)** — Tomás: «esto de otra manera» (Resumen de las 21). A la pregunta: «Cómo se ve en Finanzas». S21 y T21.
- **L29 (2026-12-15)** — Tomás: «sacar conversaciones, sacar eso de la imagen» (captura de una barra de desplazamiento con flechas). S22 y T22. Deja sin efecto la parte de S14 «Se ve la respuesta, nadie contesta» en la demo: sin chats, las respuestas no se muestran; el aviso de BAJA queda.
- **L30 (2026-12-15)** — Diseño `design/resumen-21/`: `01-vista-previa-whatsapp.html` (tarjeta tipo chat y columna con botones), `02-resumen-en-tarjeta.html` (números ordenados con interruptor «Números / Mensaje»), `03-barra-arriba.html` (barra fina arriba de Finanzas que se despliega). Las tres suman «Copiar texto». Falta que Tomás elija.
- **L31 (2026-12-15)** — T22 hecho. Tomás pidió pasar la tabla de las 3 formas de conectar WhatsApp para armar el presupuesto con Claude: `interno/opciones-whatsapp.md` (alcance sin bot, 3 opciones, costos recalculados con el volumen real de la planilla: Meta USD 37 a 53 por mes, supuestos marcados). Guion: corregidos «Mostrador» → «Inicio» y la mención a «Clientes que no vuelven» en Finanzas.
- **L32 (2026-12-15)** — Tomás: «La 2 y si commitea y pushea». Elegida `design/resumen-21/02-resumen-en-tarjeta.html` para T21. T14 a T22 (salvo T21) van en un solo commit: comparten archivos del Mostrador, Notificaciones y Lateral.
- **L33 (2026-12-15)** — PR #19 (T14-T22) mergeado a `main` (1c86255), verificado en producción (menú con «Inicio»). Tomás: «estamos pensando un rediseño de caja, no nos convence mucho dame 3 opciones de artifcat». S23 y T23.
- **L34 (2026-12-15)** — Tomás, sobre la tarjeta del resumen: «sacalo tambien» (la comparación con la semana pasada) y «si abre la lista de clientes» («Ver en Clientes» queda como está). Sacada de la vista «Números» (total y tabla por local). La vista «Mensaje» muestra el WhatsApp tal cual, que todavía trae «+N% vs el martes pasado».
- **L35 (2026-12-15)** — PR #20 (T21) mergeado a `main` (6153df7), verificado en producción: Finanzas muestra la tarjeta con «Total del día» y «Mandármelo por WhatsApp». Diseño de Caja (S23) en `design/caja/`: `01-panel-del-dia.html` (una pantalla sin pestañas, movimientos y caja con «Contar»), `02-libro-de-caja.html` (registro con entradas, salidas y saldo de efectivo), `03-cierre-guiado.html` (tres pasos: cobrar, gastos, contar). Falta que Tomás elija.
- **L36 (2026-12-15)** — Tomás, sobre Caja: «el 1 pero con menos informacion, o de una manera para no tener tanta informacion asi ellos lo ven bien». Elegida `design/caja/01-panel-del-dia.html`, a simplificar antes de implementar.
- **L37 (2026-12-15)** — Tomás: «PARA usa la A, pero que el apartado de efectivo en caja se vea abajo o de otra manera, eso es lo que genera mucho numero creemos». A la pregunta: «La 01, completa». Se arma `design/caja/05-panel-caja-abajo.html`: la 01 con el efectivo en caja abajo, plegado.
- **L38 (2026-12-15)** — Artboard `05-panel-caja-abajo.html` (la 01 con el efectivo en una barra abajo que se despliega al contar; 89 → 61 datos a la vista). Tomás: «sii me sirve asi OK implementalo». Confirmado: al abrir «Contar la caja» la lista se achica; el desglose del efectivo solo se ve abierto.
- **L39 (2026-12-15)** — T23 revisado con Tomás en :3001: «si commitea y pushea». Queda como está: deshacer un cobro en efectivo después de contar no pide volver a contar.
- **L40 (2026-12-15)** — PR #21 (T23) mergeado a `main` (3c2bf18) con Vercel en verde. Verificado en https://demo-lavadero.vercel.app: Caja muestra «Movimientos de hoy» y el botón «Contar la caja» en la barra de abajo.
- **L41 (2026-12-16)** — Prueba de unslop-anything en `/tmp/lavadero-unslop` (sin commit): veredicto «cambia poco». Tomás: «todavia no, ezequiel la va a mostrar en un rato». Después: «el cliente entro!!! asique fijate de hacer eso que me habias dicho que te dio la skill». S24 y T24: parche de la copia aplicado a `tomas/unslop` y Ajustes con `arranque`.
- **L42 (2026-12-16)** — T24 revisado con Tomás en :3001: «si commmitea y pushea».
