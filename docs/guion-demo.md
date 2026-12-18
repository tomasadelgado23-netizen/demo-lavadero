# Guion de la demo (5 minutos)

Link: https://demo-lavadero.vercel.app

Conviene mostrarla en la notebook: el sistema ocupa toda la pantalla, como lo usaría
el encargado. Al entrar pregunta **¿En qué local estás?**, con una tarjeta por local (su
WhatsApp, sus pendientes y sus clientes); todo lo que se ve después es de ese local (cada uno
con su WhatsApp, sus clientes, sus precios y sus avisos), y se acuerda: el encargado lo elige
una sola vez. Se cambia con **Cambiar de local**, arriba en la barra de la izquierda (en el
celular, **Cambiar** en la cabecera). Los dos juntos, en Finanzas. Cada vez que sale un WhatsApp, abajo dice «En la demo es simulado.» y,
si el cliente tiene un celular real, ofrece **Abrir en WhatsApp** (o **Ver en Finanzas**, si es el
resumen del dueño). No hay chats en pantalla: lo que contesta el cliente lo lee el local en su WhatsApp. Antes de empezar, abrí la demo en una pestaña nueva: cada pestaña arranca con los datos de cero (no olvida el
local elegido). Poné el
navegador en pantalla completa, con el zoom en 100%.

**Primero preguntá, después mostrá.** Las preguntas están en `interno/`. La más
importante es qué le interesa más: el aviso, que los clientes vuelvan o ver los dos
locales. Según la respuesta, quedate más tiempo en ese paso.

| # | Qué hacés | Qué decís |
|---|---|---|
| 1 | En **¿En qué local estás?**, tocá **Local 2** (si ya estás adentro en el Local 1, tocá **Cambiar de local** arriba a la izquierda). En **Inicio** (el tablero del día: **Esperando → Lavando → Para retirar**), escribí la patente arriba y apretá Enter, o tocá **Entra un auto**: se abre la carga al costado. Pedile el celular y el nombre (si ya vino, el nombre aparece solo), elegí un servicio y tocá **Cargar en Local 2**. La hoja se cierra y el auto aparece en **Lavando**. Si cerrás la hoja a la mitad (Esc), lo escrito queda: el botón dice «Seguir con …». | "Cada local entra al suyo, con su WhatsApp. Esto es todo lo que carga tu empleado." |
| 2 | En **Lavando**, tocá **Listo** en su auto y después **Sí, avisar**: pasa a **Para retirar** («listo 17:32 · avisado»). Ahí mismo tocá **Cobrar** y **Efectivo**: sale de la lista (abajo, **Deshacer** lo devuelve). También se cobra desde **Caja**, en «Falta cobrar» *(corregido 2026-12-15, S23)*. Mostrá en **Ajustes → Mensajes** que el texto lo escribe él, y que arriba se cambia el **Nombre del negocio** (por ejemplo «Lavadero Sierras»): cambia la cabecera y los mensajes de los dos locales. | "Nadie tuvo que escribir nada, y el mensaje dice lo que vos dirías." |
| 3 | Abajo, tocá **Abrir en WhatsApp** (sale si cargaste un celular real; con los de ejemplo, no): se abre tu WhatsApp con el aviso escrito para ese cliente, y lo mandás vos. Le llega a su teléfono. | "En la versión real el aviso sale solo, desde el número de cada local. Lo que te contesten lo lee y lo contesta tu gente desde el WhatsApp del local, no un robot." |
| 4 | Abrí **Caja**: una sola pantalla con Facturado, Cobrado, Falta cobrar y Gastos arriba, y **Movimientos de hoy** abajo. Su auto está primero, en «Falta cobrar»: tocá **Cobrar** y **Efectivo**, y mirá cómo sube **Efectivo en caja** en la barra de abajo (si te equivocaste de medio, **Deshacer** en su fila). Tocá **Cargar gasto**, cargá uno por transferencia: la hoja dice «no sale de la caja» y el efectivo en caja no se mueve; uno en efectivo, sí lo baja. Los filtros **Cobros**, **Gastos** y **Efectivo** muestran cada cosa por separado. *(corregido 2026-12-15, S23)* | "Al final del día ya sabés cuánto es efectivo, cuánto transferencia, cuánto tarjeta y en qué se gastó. Sin sumar a mano." |
| 5 | Abrí **Clientes** y buscá su patente o su celular. Tocá **Ver ficha**: sus autos y todo lo que se le hizo en ese local, con cuánto y cómo pagó. | "La base se arma sola, la de cada local. Si va a los dos, está en los dos, con lo de cada uno. Lo primero que le preguntes al cliente te trae su historial." |
| 6 | Tocá **Pasar 15 días**: salen los recordatorios a los que se pasaron de su ritmo (abajo dice «En la demo es simulado.»). | "Cada cliente tiene su ritmo. Cuando se pasa, le llega un recordatorio suave, sin descuento. Si contesta, le contesta tu gente. Si lavó en el otro local, está al día: no le llega nada." |
| 7 | Abrí **Notificaciones**: en el Local 2 a un cliente se le venció la cera del premium (en el Local 1, a dos más). Tocá **Ofrecérselo**. | "El sistema le avisa a tu gente a quién venderle un premium. Nadie tiene que acordarse." |
| 8 | Abrí **Clientes → Promos**, elegí **Traé tu auto** y tocá **Mandar a N clientes** (o activá una promo y avisala desde Promos activas): sale por el WhatsApp del local a todos sus clientes que no pidieron la baja. | "El WhatsApp es para avisar y para promos. Si alguien contesta una promo, no le responde un robot: le contesta tu gente." |
| 9 | En **Notificaciones**, en un **No vuelve**, tocá **Mandar promo**. Después abrí **Clientes → Seguimiento**: quién se pasó de su ritmo y los perdidos. | "Hoy, ¿cómo te enterás de quién dejó de venir? Acá te avisa." |
| 10 | Tocá **Cambiar de local** y elegí **Local 1**. En **Caja**, tocá **Contar la caja** en la barra de abajo: se abre con de dónde sale el efectivo. Poné $500 menos que lo esperado: pide la nota; escribí "faltó cambio" y **Guardar**. La barra dice «Faltan $500»; si después cobrás otro auto en efectivo, dice «cambió el efectivo después de contar» y **Volvé a contar** *(corregido 2026-12-15, S23)*. Tocá **Ir a las 21 hs** y después **Ver en Finanzas**: abajo está la tarjeta **Resumen de las 21**: en **Números**, el total, lo cobrado y lo que falta cobrar, una fila por local con su caja (en rojo el local donde falta plata o no se contó, con su detalle); en **Mensaje**, el texto exacto que le llegó, con **Copiar texto**. **Mandármelo por WhatsApp** lo abre en tu WhatsApp. | "Los dos locales y la caja en una pantalla del celular, sin abrir ningún sistema. Si falta plata, te enterás esa misma noche y sabés en qué local." |
| 11 | Abrí **Finanzas**: **Hoy** da lo mismo que Caja. Pasá a **Semana** y **Mes**, y a **Local 1** y **Local 2**. | "¿Cuánto ganaste este mes? Acá lo ves sin sumar nada a mano. Ojo: es después de los gastos que cargaste, sin sueldos ni alquiler." |
| 12 | En **Clientes → Promos**, activá **Segundo auto** al 30%. Cargá dos autos con el mismo WhatsApp en ese local: el segundo sale con 30% menos y dice por qué. | "Vos inventás la promo, en cada local la suya; el sistema la cumple sola, sin que el encargado haga cuentas." |
| 13 | En **Caja**, tocá **Cargar gasto**, elegí **Los dos locales** y cargá «Contador» en efectivo: la hoja dice «no sale de ninguna caja», en la lista queda marcado «Gasto conjunto» y el efectivo en caja de la barra no se movió (tampoco en el otro local) *(corregido 2026-12-15, S23)*. Abrí **Finanzas → Los dos**: está en **Gastos conjuntos**, con los del mes; en **Local 1** y **Local 2** no aparece. | "Lo que es de los dos, como el contador o la publicidad, se carga una vez y va aparte: no se reparte y no le saca plata a la caja de ninguno." |
| 14 | En el Local 2, abrí **Ajustes → Servicios**. Abajo, en **Nuevo servicio**, poné «Lavado de motos», $18.000, y tocá **Agregar**. En **Inicio** aparece como una tarjeta más; en el Local 1, no. Volvé a Ajustes y tocá **Dejar de ofrecer** en uno: pasa a «No se ofrecen» y deja de salir al cargar, pero el historial lo sigue nombrando. | "Los servicios los armás vos, en cada local: agregás, cambiás el precio o dejás de ofrecer uno sin perder lo que ya hiciste." |
| 15 | En el Local 2, en **Inicio**, arriba dice cuántos lugares hay ocupados («2 de 3 lugares ocupados»). Cargá autos hasta llenarlo: el siguiente queda en el carril **Esperando** («No hay lugar: queda esperando. Entra cuando se libere uno.»). En el auto de Lavando que entró primero tocá **Listo** y **Sí, avisar**: pasa a **Para retirar**, libera su lugar y el que esperaba entra solo a Lavando. En **Ajustes → Horario y lugares** se cambian el horario, los días y cuántos autos se lavan a la vez. | "No trabajás con turnos: el que llega entra si hay lugar, y si no, espera. Cuando un auto queda listo, tu lavador toca Listo y el próximo ya entra. Nadie tiene que acordarse quién seguía." |
| 16 | En el **Local 1**, abrí **Notificaciones**: está **Pidió la baja de promos** de Lucía («BAJA», lo que contestó a «Traé tu auto»). Tocá **Dar de baja**: no se le escribe nada y deja de recibir promos en los dos locales. Volvé a **Clientes → Promos**, mandá **Traé tu auto** y mostrá que a Lucía no le llegó (la cuenta de clientes bajó en uno). En su ficha (**Clientes → Ver ficha**), **Recibe promos** muestra «No» y se puede volver a «Sí». | "El WhatsApp avisa y manda promos; lo que te contestan lo lee tu gente. Si alguien pide la baja, te aparece y la das vos con un toque, para los dos locales. El aviso de auto listo le sigue llegando." |

## Para no meter la pata

- **El WhatsApp de la pantalla es simulado** y lo dice. El paso 3 sale de tu propio
  WhatsApp y lo mandás vos: aclaralo.
- Antes de mostrarla, probá el emoji: cargá un auto con **tu** celular, tocá **Listo**,
  **Sí, avisar** y después **Abrir en WhatsApp** desde el teléfono, y mandátelo a vos
  mismo (o a un WhatsApp de prueba). Tiene que llegar el 🚗, no un «�». Lo mismo con
  **Mandármelo por WhatsApp** en Finanzas.
- Los clientes, los precios y los números son inventados. El auto que cargás sí se
  suma al reporte.
- **Nadie le contesta solo al cliente.** El WhatsApp avisa (auto listo), recuerda (los que no vuelven) y manda promos; lo que el cliente contesta lo lee y lo contesta alguien del local desde su WhatsApp (la demo no muestra chats). La BAJA tampoco se da sola: aparece en Notificaciones y el encargado toca **Dar de baja** (vale para los dos locales). Un asistente que conteste consultas es un agregado a futuro: no lo prometas como parte de esto. Ninguna confirmación dice «enviado»: en la demo no sale solo y lo dice («En la demo es simulado.»).
- **Ir a las 21 hs** termina los autos que seguían adentro a la hora que tarda su
  servicio (de 30 a 60 minutos después de empezar a lavarse, nunca después de las 21): por eso
  en **Para retirar** pueden quedar con una hora anterior a la del reloj. Los que estaban
  esperando empiezan cuando se libera un lugar, por orden de llegada.
- No prometas precio, fecha ni factura. No hay turnos ni reservas: los lugares son autos lavándose a la vez en cada local. La caja de la demo
  suma cobros y gastos; conciliar contra el extracto del banco no está.
- En el celular, la barra de abajo es Inicio, Caja, Clientes, Avisos y Finanzas; **Ajustes**
  está arriba, en el ícono al lado de **Cambiar**. El Inicio muestra un paso por vez
  (pestañas Esperando, Lavando y Retirar) y **Entra un auto** queda fijo abajo.
- Si carga su número real, cerrá la pestaña al terminar: se guarda solo en esa
  pestaña, y se borra al cerrarla.
