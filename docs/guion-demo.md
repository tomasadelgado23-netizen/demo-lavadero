# Guion de la demo (5 minutos)

Link: https://demo-lavadero.vercel.app

Conviene mostrarla en la notebook: el sistema ocupa toda la pantalla, como lo usaría
el encargado. Al entrar pregunta **¿En qué local estás?**, con un botón por local (y
cuántos autos tiene sin cobrar); todo lo que se ve después es de ese local (cada uno
con su WhatsApp, sus clientes, sus precios y sus avisos), y se acuerda: el encargado lo elige
una sola vez. Se cambia tocando el nombre del local, arriba a la izquierda (también en el
celular). Los dos juntos, en Finanzas. Cada vez que hay un WhatsApp para mandar, abajo,
si el cliente tiene un celular real, aparece **Abrir en WhatsApp** con el mensaje escrito. No hay chats en pantalla: lo que contesta el cliente lo lee el local en su WhatsApp. Antes de empezar, abrí la demo en una pestaña nueva: cada pestaña arranca con los datos de cero (no olvida el
local elegido). Poné el
navegador en pantalla completa, con el zoom en 100%.

**Primero preguntá, después mostrá.** Las preguntas están en `interno/`. La más
importante es qué le interesa más: el aviso, que los clientes vuelvan o ver los dos
locales. Según la respuesta, quedate más tiempo en ese paso.

| # | Qué hacés | Qué decís |
|---|---|---|
| 1 | En **¿En qué local estás?**, tocá **Local 2** (si ya estás adentro en el Local 1, tocá el nombre del local arriba a la izquierda). En **Inicio** (el tablero del día: **En cola → Lavando → Secado → Listos**), tocá **Cargar auto**: se abre la carga al costado. Escribí la patente, pedile el celular y el nombre (si ya vino, el nombre aparece solo), elegí un servicio, poné la **Hora de retiro** y tocá **Cargar auto**. La hoja se cierra y el auto aparece en **Lavando**. Si cerrás la hoja a la mitad (Esc), lo escrito queda: el botón dice «Seguir con …». | "Cada local entra al suyo, con su WhatsApp. Esto es todo lo que carga tu empleado." |
| 2 | En **Lavando**, tocá **A secado** en su auto; en **Secado**, tocá **Listo** y después **Listo y avisar**: pasa a **Listos**. Ahí mismo tocá **Cobrar** y **Efectivo**: sale de la lista (abajo, **Deshacer** lo devuelve). También se cobra desde **Caja**, en «Falta cobrar» *(corregido 2026-12-15, S23)*. Mostrá en **Ajustes → Mensajes** que el texto lo escribe él, y que arriba se cambia el **Nombre del negocio** (por ejemplo «Lavadero Sierras»): cambia la cabecera y los mensajes de los dos locales. | "Nadie tuvo que escribir nada, y el mensaje dice lo que vos dirías." |
| 3 | Abajo, tocá **Abrir en WhatsApp** (sale si cargaste un celular real; con los de ejemplo, no): se abre tu WhatsApp con el aviso escrito para ese cliente, y lo mandás vos. Le llega a su teléfono. | "En la versión real el aviso sale solo, desde el número de cada local. Lo que te contesten lo lee y lo contesta tu gente desde el WhatsApp del local, no un robot." |
| 4 | Abrí **Caja**: una sola pantalla con **Efectivo en caja**, Cobrado y Gastos arriba, y **Falta cobrar** y **Movimientos** abajo. Si dejaste un auto listo sin cobrar, está en **Falta cobrar**: tocá **Cobrar** y **Efectivo**, y mirá cómo sube **Efectivo en caja** (si te equivocaste de medio, **⋯** en su fila y **Deshacer**). Tocá **Cargar gasto**, cargá uno por transferencia: el efectivo en caja no se mueve; uno en efectivo, sí lo baja. Los filtros **Cobros** y **Gastos** muestran cada cosa por separado. *(corregido 2026-12-15, S23)* | "Al final del día ya sabés cuánto es efectivo, cuánto transferencia, cuánto tarjeta y en qué se gastó. Sin sumar a mano." |
| 5 | Abrí **Clientes** y buscá su patente o su celular. Tocalo y se abre su ficha: sus autos y todo lo que se le hizo en ese local, con cuánto y cómo pagó. | "La base se arma sola, la de cada local. Si va a los dos, está en los dos, con lo de cada uno. Lo primero que le preguntes al cliente te trae su historial." |
| 6 | En **Avisos**, en uno que se pasó de su ritmo, tocá **Mandar recordatorio** y después, abajo, **Abrir en WhatsApp**. | "Cada cliente tiene su ritmo. Cuando se pasa, le llega un recordatorio suave, sin descuento. Si contesta, le contesta tu gente. Si lavó en el otro local, está al día: no le llega nada." |
| 7 | Abrí **Avisos**: en el Local 2 a un cliente se le venció la cera del premium (en el Local 1, a dos más). Tocá **Ofrecer premium**. | "El sistema le avisa a tu gente a quién venderle un premium. Nadie tiene que acordarse." |
| 8 | Abrí **Clientes → Promos**, elegí **Traé tu auto** y tocá **Mandar a N clientes** (o activá una promo y avisala desde **Promos activas**). Abajo, **Abrir en WhatsApp** abre el mensaje escrito para mandarlo a los clientes que no pidieron la baja. | "El WhatsApp es para avisar y para promos. Si alguien contesta una promo, no le responde un robot: le contesta tu gente." |
| 9 | En **Avisos**, en uno que no vuelve, tocá **Mandar promo**. Después abrí **Clientes → Seguimiento**: quién se pasó de su ritmo y los perdidos. | "Hoy, ¿cómo te enterás de quién dejó de venir? Acá te avisa." |
| 10 | Tocá el nombre del local, arriba, y elegí **Local 1**. En **Caja**, tocá **Contar la caja**, al lado de **Efectivo en caja**. Poné $500 menos que lo que tiene que haber: pide **Por qué no coincide**; escribí "faltó cambio" y tocá **Guardar conteo**. Al lado del efectivo dice «Faltan $500»; si después cobrás otro auto en efectivo, dice «Volvé a contar». Abrí **Finanzas** y tocá **Mandar resumen por WhatsApp**: abre tu WhatsApp con el resumen de hoy de los dos locales. | "Los dos locales y la caja en una pantalla del celular, sin abrir ningún sistema. Si falta plata, te enterás esa misma noche y sabés en qué local." |
| 11 | Abrí **Finanzas**: **Hoy** da lo mismo que Caja. Pasá a **Semana** y **Mes**, y a **Local 1** y **Local 2**. | "¿Cuánto ganaste este mes? Acá lo ves sin sumar nada a mano. Ojo: es después de los gastos que cargaste, sin sueldos ni alquiler." |
| 12 | En **Clientes → Promos**, activá **Segundo auto** al 30%. Cargá dos autos con el mismo WhatsApp en ese local: el segundo sale con 30% menos y dice por qué. | "Vos inventás la promo, en cada local la suya; el sistema la cumple sola, sin que el encargado haga cuentas." |
| 13 | En **Caja**, tocá **Cargar gasto**, elegí **Los dos locales** y cargá «Contador» en efectivo: en la lista dice «de los dos locales» y el efectivo en caja no se movió (tampoco en el otro local) *(corregido 2026-12-15, S23)*. Abrí **Finanzas → Los dos locales**: está en **Gastos**, «de los dos locales»; en **Local 1** y **Local 2** no aparece. | "Lo que es de los dos, como el contador o la publicidad, se carga una vez y va aparte: no se reparte y no le saca plata a la caja de ninguno." |
| 14 | En el Local 2, abrí **Ajustes → Servicios**. Tocá **Agregar servicio**, poné «Lavado de motos», $18.000, y tocá **Agregar servicio**. Al tocar **Cargar auto** en **Inicio** aparece como un servicio más; en el Local 1, no. Volvé a Ajustes, tocá un servicio y después **Dejar de ofrecer**: queda «No se ofrece» y deja de salir al cargar, pero el historial lo sigue nombrando. | "Los servicios los armás vos, en cada local: agregás, cambiás el precio o dejás de ofrecer uno sin perder lo que ya hiciste." |
| 15 | En el Local 2, en **Inicio**, cargá autos hasta llenar **Lavando** (arriba de la columna dice «Lleno»): el siguiente queda **En cola** («No hay lugar: queda en cola. Entra cuando se libere uno.»). En un auto de Lavando tocá **A secado**: libera su lugar y entra solo el de la cola que se retira antes. En **Ajustes → Local** se cambian el horario, los días y cuántos autos se lavan a la vez. | "No trabajás con turnos: el que llega entra si hay lugar, y si no, espera. Cuando un auto pasa a secado, tu lavador toca A secado y el próximo ya entra. Nadie tiene que acordarse quién seguía." |
| 16 | En el **Local 1**, abrí **Avisos**: está el de Lucía, «Pidió no recibir más promos». Tocá **Dar de baja**: no se le escribe nada y deja de recibir promos en los dos locales. Volvé a **Clientes → Promos**, mandá **Traé tu auto** y mostrá que a Lucía no le llegó (la cuenta de clientes bajó en uno). En su ficha (en **Clientes**, tocala), **Recibe promos** queda sin marcar y se puede volver a marcar. | "El WhatsApp avisa y manda promos; lo que te contestan lo lee tu gente. Si alguien pide la baja, te aparece y la das vos con un toque, para los dos locales. El aviso de auto listo le sigue llegando." |

## Para no meter la pata

- **Ningún WhatsApp sale solo.** Salen de tu propio WhatsApp y los mandás vos: aclaralo.
- Antes de mostrarla, probá el emoji: cargá un auto con **tu** celular, tocá **A secado**, **Listo**,
  **Listo y avisar** y después **Abrir en WhatsApp** desde el teléfono, y mandátelo a vos
  mismo (o a un WhatsApp de prueba). Tiene que llegar el 🚗, no un «�». Lo mismo con
  **Mandar resumen por WhatsApp** en Finanzas.
- Los clientes, los precios y los números son inventados. El auto que cargás sí se
  suma al reporte.
- **Nadie le contesta solo al cliente.** El WhatsApp avisa (auto listo), recuerda (los que no vuelven) y manda promos; lo que el cliente contesta lo lee y lo contesta alguien del local desde su WhatsApp (la demo no muestra chats). La BAJA tampoco se da sola: aparece en Avisos y el encargado toca **Dar de baja** (vale para los dos locales). Un asistente que conteste consultas es un agregado a futuro: no lo prometas como parte de esto. Ninguna confirmación dice «enviado»: no sale solo.
- No prometas precio, fecha ni factura. No hay turnos ni reservas: los lugares son autos lavándose a la vez en cada local. La caja de la demo
  suma cobros y gastos; conciliar contra el extracto del banco no está.
- En el celular, la barra de abajo es Inicio, Detailing, Caja, Clientes y Avisos; **Finanzas** y **Ajustes**
  están arriba, en **⋯**. El Inicio muestra una etapa por vez
  (pestañas En cola, Lavando, Secado y Listos) y **Cargar auto** queda fijo abajo.
- Si carga su número real, cerrá la pestaña al terminar: se guarda solo en esa
  pestaña, y se borra al cerrarla.
