# SPEC — Demo lavadero de autos con dos locales

Adaptado del spec de Grok del 8/12/2026. Lo del cliente y lo comercial está en
`interno/`, fuera del repo.

## 1. El momento de la demo

El dueño deja su propio número como cliente, el encargado toca Listo y a los
segundos llega el WhatsApp con el importe. Después se adelanta
el reloj, llega el recordatorio (sin descuento), contesta y el bot le reserva. Al final,
el dueño ve en Finanzas cuánto ganó cada local y el resumen de las 21.

1. **Entra el auto.** El encargado carga patente, teléfono, nombre del cliente, servicio, adicionales y una nota si hace falta, en el local que eligió al entrar. Si la patente o el teléfono ya vinieron, el nombre aparece escrito y la pantalla le dice con qué patente. *(Corregido 2026-12-15, S1 de la revisión del 14/12: antes el nombre era opcional y estaba plegado con los adicionales.)* *(Corregido 2026-12-14: antes el local se elegía en cada carga, con un selector arriba del Mostrador. Tomás eligió «la 2»: el local se elige al entrar, S32.)*
2. **Listo** (botón verde). Confirma la patente y sale el WhatsApp con el nombre del local y el importe. El texto lo escribe el dueño en Ajustes, pestaña Mensajes. *(Corregido 2026-12-11: antes llevaba la foto del auto. Ezequiel pidió sacarla: «Remove the photo step».)*
3. **Queda en la base.** La persona (su teléfono) con sus autos, último lavado y local. Cada local ve a sus clientes: el que fue a los dos aparece en los dos, con el historial y el chat de cada uno. *(Corregido 2026-12-14: antes la base era una sola para los dos locales. Tomás: «son 2 lugares distintos con whatsapp distintos».)*
4. **Recompra.** Cuando se pasa de su ritmo sale un recordatorio suave; si responde, reserva. Si sigue sin venir, el equipo lo recontacta.
5. **Promo segmentada.** Al que no vuelve, desde el aviso para recontactar, y a la lista de perdidos.
6. **Reporte.** A las 21 hs, un solo mensaje corto con el total de los dos locales, una línea por local y la caja de cada uno; también puede preguntar.
7. **Caja.** Cada auto terminado se cobra en efectivo, por transferencia, con crédito o con
   débito; los gastos se cargan por local, o para los dos locales (gastos conjuntos: no se reparten
   y no salen de ninguna caja); el cierre del día sale solo. *(Corregido 2026-12-14:
   antes se cobraba a una de las cuentas del dueño. Tomás: «es irrelevante desde donde transfiere
   cada uno, solamente seria transferencia, efectivo, credito o debito».)*
8. **Un WhatsApp por local.** Local 1 (351 555-0101) y Local 2 (351 555-0202) tienen cada uno su número, sus precios, su aviso de listo, su plazo del premium, su seguimiento, sus promos y su actividad (chats, notificaciones, reservas a medio armar). El mensaje llega al número de un local: el bot no pregunta a qué local va. La baja vale para los dos y la espera entre mensajes de venta mira los dos: la persona es una. Al entrar, «¿En qué local estás?» muestra una tarjeta por local con su WhatsApp, sus pendientes y sus clientes; lo elegido queda guardado en esa computadora (no lo borra «Reiniciar») y adentro se ve «Local N», su número y «Cambiar de local». *(Nuevo 2026-12-14, S32.)*

## 2. Alcance

| Función | Demo | Producto |
|---|---|---|
| Carga mínima y botón Listo | Sí | Sí |
| Servicios y adicionales del lavadero, cada local los suyos: alta, baja y modificación en Ajustes | Sí | Sí, con sus precios |
| Buscar al cliente por teléfono | Sí | Sí |
| Nota por cliente ("sin siliconas") | Sí | Sí |
| Caja del día: cobro por medio, gastos y cierre | Sí | Sí |
| Un cliente con varios autos | Sí | Sí |
| Aviso al equipo cuando se vence la cera de un premium | Sí, a los 60 días | Sí, con el plazo que defina el dueño |
| Conciliar contra el extracto del banco | No | A definir |
| WhatsApp de auto listo con local e importe, texto editable | Sí, simulado | Sí |
| Un número de WhatsApp por local, con sus precios, promos y clientes | Sí, simulado | Sí |
| Base de clientes armada sola | Sí | Sí |
| Seguimiento de los que no vuelven, con el ritmo de cada uno | Sí, adelantando el reloj 15 días | Sí, todos los días |
| Promo al que no vuelve y a los perdidos | Sí | Sí |
| Reporte de los dos locales al dueño | Sí | Sí |
| El dueño ve el resumen de las 21 en Finanzas y se lo manda por WhatsApp (api.whatsapp.com) | Sí | Sí, automático |
| Pase a una persona | Sí | Sí |
| Cupos por turno de 1 hora en cada local: el bot ofrece el otro local si está lleno, «Agenda de hoy» en Mostrador | Sí | Sí |
| Factura electrónica | No | Solo si no factura con otra cosa |
| Leer un cuaderno viejo desde una foto | No | Fase 2 |

*(Cambios contra el original, 2026-12-08: el original pedía Kapso con un número
real y un X de 2 minutos. La primera versión simula el WhatsApp en pantalla y
adelanta el reloj con un botón: no depende de cuentas, claves ni plantillas
aprobadas. La factura era opcional y queda afuera.)*

## 3. Datos de ejemplo

"Lavadero", Local 1 y Local 2, cada uno con su WhatsApp (351 555-0101 y 351 555-0202). Unos 40 clientes: 25 que vienen seguido, cada uno siempre a su local, y 15 con su ritmo propio, repartidos entre los dos (4 para recontactar, dos por local; 2 perdidos, uno por local; 3 que volvieron después del recordatorio), y un día con 25 autos entre los dos locales. Los dos locales arrancan con los mismos precios y textos. Precios inventados:

*(Corregido 2026-12-12: antes el negocio se llamaba "Lavadero Sierras". Tomás pidió dejarlo solo como "Lavadero".)* *(Nuevo 2026-12-15, S8 de la revisión del 14/12: «Lavadero» es el nombre con el que arranca; el dueño lo cambia en Ajustes → Mensajes, «Nombre del negocio», uno para los dos locales, de 1 a 40 letras. Va arriba en la app, en la pestaña del navegador y en los mensajes, con la marca `{negocio}`.)*

| Servicio | Precio |
|---|---|
| Tradicional | $30.000 |
| Intermedio | $36.000 |
| Premium | $58.000 |
| Super premium | $75.000 |

| Adicional | Precio |
|---|---|
| Motor | +$20.000 |
| Chasis | +$25.000 |
| Óptica | +$25.000 |
| Detailing | +$60.000 |
| Recarga de matafuego | +$20.000 |

Cada local tiene su lista de servicios y de adicionales, y el dueño la arma en
**Ajustes → Servicios** y **Ajustes → Adicionales** del local donde está («Servicios de
Local N»): cambia nombre, qué incluye (opcional) y precio de cada uno; agrega uno
nuevo, que queda solo en ese local; y **Dejar de ofrecer** lo saca de la carga de autos
sin borrarlo (va abajo, apagado, en «No se ofrecen», y **Volver a ofrecer** lo trae).
El nombre es obligatorio, de hasta 30 letras, y no se repite en ese local (sin mirar
acentos ni mayúsculas, tampoco con uno que no se ofrece); el precio sigue la regla de
los montos y no puede ser cero. Un local no se puede quedar sin servicios para
ofrecer; sin adicionales, sí. Cada lavado guarda su importe: un precio nuevo vale para
lo que se cargue después. El historial, Por cobrar y los avisos nombran el trabajo con
el nombre de hoy, aunque ya no se ofrezca. El aviso de cera vencida es solo de
Premium y Super premium (aunque se renombren); un servicio nuevo nunca lo dispara.
*(Nuevo 2026-12-14, S37. Tomás: «EN SERVICIOS ES VIABLE UN ABM? ALTA BAJA Y
MODIFICACION DE LOS MISMOS?»; antes los cuatro nombres eran fijos y solo se editaban
descripción y precio, S19.)*

Tres clientes tienen dos autos. Tres hicieron premium hace 48 a 56 días: al pasar
15 días, al equipo le llega el aviso de que se les venció la cera.

Medios de pago, fijos e iguales en los dos locales: efectivo, transferencia, crédito y débito.
Solo el efectivo entra y sale de la caja.
Hoy tiene tres gastos cargados y los autos terminados en los últimos 45 minutos
siguen por cobrar. En el mes hay dos gastos conjuntos: los honorarios del contador
(transferencia) y publicidad en redes (crédito).

El descuento prometido se aplica al total, adicionales incluidos. Algunos clientes
traen una nota de ejemplo.

*(Cambio, 2026-12-10: los servicios siguen los que usa un lavadero real de la zona,
con precios inventados del mismo orden.)*

## 4. Criterios de aceptación

1. El encargado carga un auto (patente, teléfono, nombre, servicio) en el local elegido al entrar, en menos de 30 segundos, sobre todo desde la computadora del local. La patente tiene que ser AAA 000 (vieja) o AA 000 AA (Mercosur), sin importar espacios, guiones ni mayúsculas; si no, no se carga: «La patente tiene que ser como AAA 000 o AA 000 AA.». El nombre es obligatorio si el cliente es nuevo o no lo tenemos: «Poné el nombre del cliente.». Si ya lo tenemos viene escrito; cambiarlo lo corrige en su ficha y vaciarlo lo deja como estaba. *(Corregido 2026-12-14: antes no había mínimo y se cargaban «Q 7», «AB 1» o «1234567». Lo encontró Ezequiel probando la demo. Corregido 2026-12-15, S1 de la revisión del 14/12: antes un formato que no era argentino se advertía pero se cargaba igual, y el nombre era opcional.)*
2. Al tocar Listo y confirmar la patente, el cliente recibe en menos de un minuto un WhatsApp con el nombre del local y el importe, con el texto que eligió el dueño. Sin `{patente}`, el texto no se guarda. El de arranque dice «¡Hola, Juan! 🚗 Tu auto AB123CD ya está listo. Pasalo a buscar por el Local 1 de Lavadero.» y el trabajo con su precio; `{negocio}` es el nombre de Ajustes. Los emoji llegan enteros: el enlace va a api.whatsapp.com y no a wa.me, cuya redirección los cambiaba por «�», y ningún texto se corta por la mitad de un emoji. *(Corregido 2026-12-15, S8: antes decía «Pasalo a buscar por Lavadero, Local 1» y el emoji llegaba roto.)* El aviso de cera vencida del premium sale a los días que pone el dueño (60 de entrada, entre 7 y 365). *(Corregido 2026-12-11: antes llevaba la foto del auto. Ezequiel pidió sacarla: «Remove the photo step».)*
3. Cada lavado crea o actualiza al cliente en la base con patente, último lavado y local.
4. Con el reloj adelantado, al cliente que se pasó de su ritmo le sale un recordatorio sin descuento, y si responde con un día, el bot confirma una reserva en el local de ese WhatsApp, sin preguntar el local (si nombra un local, no es una duda). *(Corregido 2026-12-14: antes el bot pedía «un día y un local»; cada local tiene su número, S32.)* *(Corregido 2026-12-12: antes era «a los 15 días, recordatorio con 15% de descuento» para todos. Ezequiel pidió que cada cliente tenga su ritmo y que el recordatorio sea «Sin descuento»; la promo pasa a la etapa de recontactar.)*
5. El dueño le manda una promo al que no vuelve (desde Notificaciones) y a la lista de perdidos (desde Clientes → Seguimiento). *(Corregido 2026-12-12: antes era «a la lista de clientes que no vienen hace más de 30 días»; la pestaña «No vienen» pasó a ser «Seguimiento».)*
6. El reporte de los dos locales llega por WhatsApp y entra en una pantalla de celular (unas 12 líneas): primero el total del día de los dos (monto, autos y «+12% vs el martes pasado») y, si quedó algo sin cobrar, lo cobrado y lo que falta cobrar; después una línea por local con su variación; después la caja en una línea por local (efectivo en caja y «faltan», «sobran», «contada, coincide» o «todavía no contó la caja»). El detalle por medio y los gastos van solo del local con algo raro (faltante, sin contar o movimientos después de contar); si no hay nada raro, termina con «Detalle en Finanzas.». Los gastos conjuntos van en una línea, solo si hubo. Calculado solo desde los datos de ejemplo. *(Corregido 2026-12-15, S7: antes traía la caja completa de cada local. Tomás: «revisar ese mensaje largo».)*
7. Finanzas muestra el resumen de las 21 con los números de ahora, peso por peso igual que Caja, con «Mandármelo por WhatsApp». *(Corregido 2026-12-11: antes el dueño le preguntaba al bot en un teléfono simulado. Ezequiel pidió sacar el teléfono: «Remove the simulated phone». Finanzas ya contesta esas preguntas.)*
8. Si el cliente escribe algo que el bot no entiende, avisa al encargado en vez de inventar. Las consultas comunes las contesta solo, por reglas y con los datos del local al que escribió (o del que nombra), y cada respuesta termina con «¿Te reservo un turno?»: precios (los servicios y adicionales que ofrece hoy ese local; si nombra uno, ese: «Premium, $58.000: butacas, cera en la chapa y descontaminado de plásticos.»), «¿hacen X?» si X está en el nombre o la descripción de un servicio o adicional («¿Hacen limpieza de tapizado?» → «Sí, lo hacemos:» con el Intermedio y el Premium), horario y días (de su agenda: «En Local 1 atendemos de lunes a sábado, de 9 a 19. Los domingos cerramos.»), dónde quedan (la dirección inventada de cada local, primero la suya; se ve en Ajustes → Agenda), medios de pago (efectivo, transferencia, crédito y débito) y cuánto tarda (30 a 60 minutos según el servicio, 45 uno creado por el dueño). A «Hola» contesta qué puede hacer. Lo que no está en el catálogo («¿Arreglan rayones?») o suena a queja («me cobraron mal») va al encargado, como antes. *(Corregido 2026-12-15, T9: antes toda pregunta iba al encargado.)*
9. La demo corre con datos ficticios, sin tocar producción, y hay capturas de pantalla del recorrido.
10. La caja del día muestra, del local en el que se trabaja, lo cobrado en cada medio, los gastos, el efectivo en caja (efectivo cobrado menos los gastos en efectivo, sin el fondo para dar cambio) y, aparte, lo que falta cobrar, que no es plata que entró; lo pagado sin efectivo es gasto pero no resta de la caja. Todo se calcula solo desde los cobros y gastos cargados. Las pestañas son Por cobrar · Resumen · Gastos · Contar la caja, y se abre en Por cobrar, con la cantidad y el total pendiente en pesos: cada auto va en una línea (patente, monto y servicio), del más viejo al más nuevo por hora de listo, y «Cobrar» abre los cuatro medios: dos toques. En el celular, a 360×640 entran 4 autos enteros sobre el menú de abajo (el título lo dice la pestaña) y el servicio va entero en un segundo renglón, en letra más chica, sin «…» *(T9)*. *(Corregido 2026-12-15, S5 y S6: antes abría en Resumen y cada auto traía los cuatro botones; Tomás eligió «(b) Botón «Cobrar» que abre los 4».)* En Finanzas «Hoy», cada local da los ingresos igual a lo cobrado en Caja y los gastos igual a todos los gastos del local, en efectivo o no; lo facturado es lo cobrado más lo que falta cobrar. Cada gasto lleva con qué se pagó y de qué tipo es (insumos, personal, servicios u otro): un gasto pagado por transferencia, crédito o débito no cambia el efectivo en caja, y el dueño ve los gastos por tipo. Un monto (gasto o caja contada) se escribe en pesos enteros, con o sin puntos de miles: con centavos, negativo o de más de $10.000.000 no se guarda y se dice por qué. Un cobro con el medio equivocado se deshace y el auto vuelve a «Por cobrar»; un gasto se corrige o se anula, y la caja se recalcula desde lo que queda cargado. Los dos juntos se ven en Finanzas («Los dos») y en el reporte de las 21. *(Corregido 2026-12-14: antes Caja mostraba los dos locales a la vez, S32.)* Un gasto puede ser de los dos locales («Los dos locales» al cargarlo): se carga una vez, no se reparte, no cuenta en los gastos, la caja ni el arqueo de ningún local aunque sea en efectivo, y en Caja → Gastos va aparte, en «Gastos conjuntos de hoy», donde se corrige o se anula. En Finanzas aparece solo en «Los dos», en su apartado «Gastos conjuntos» (lista y total), sumado al total de gastos; el reporte de las 21 lo dice en una línea, después de la caja, solo si hubo. *(Nuevo 2026-12-14, S33. Tomás: «no se reparte, que haya un apartado de gastos conjuntos»; en efectivo, «De ninguna» caja.)*
11. Un auto nuevo con un teléfono conocido se suma a la ficha de esa persona; la promo le llega una vez aunque tenga dos autos.
12. A los días que eligió el dueño (60 de entrada) de un premium sin otro, el equipo recibe un aviso con un botón para ofrecérselo por WhatsApp. No a quien pidió la baja.
13. El encargado carga el efectivo que contó en cada local, sin el fondo para dar cambio. La pantalla muestra lo esperado (el efectivo en caja), lo contado y la diferencia: verde si coincide, y si falta o sobra dice cuánto. Volver a contar pisa el anterior. Solo se guarda lo contado, la nota y la hora. La respuesta de caja y el reporte de las 21 traen lo contado y la diferencia de cada local, o avisan que el local todavía no contó la caja: eso, solo desde las 21 y si ese local movió efectivo en el día (antes de las 21 el día sigue; sin efectivo no hay nada que contar). *(Corregido 2026-12-15, S6.)* No bloquea la carga.
14. En Clientes → Promos, el dueño arma una promo del local (segundo auto del día, cada N lavados o un día) y les avisa por el WhatsApp de ese local a sus clientes que no pidieron la baja. Al cargar en ese local un auto que la cumple, el importe ya sale con el descuento y la pantalla dice por qué. Las promos no se suman: va la mejor. «Traé tu auto» es solo un mensaje, sin descuento.
15. No hay teléfono simulado. En Notificaciones → Conversaciones se ve el chat con cada cliente; «Enviar por WhatsApp» abre WhatsApp (api.whatsapp.com) para mandar lo último del bot desde el WhatsApp propio (nunca a un teléfono de ejemplo), y la respuesta del cliente se escribe en un renglón rotulado «Respuesta simulada del cliente». Ningún texto de la demo dice que un mensaje «se envió» o «le llegó»: queda en el chat del cliente y la confirmación aclara «En la demo no sale solo por WhatsApp» *(S9)*.
16. Seguimiento de los que no vuelven. El ritmo de cada cliente es el promedio de días entre sus visitas (con una sola, el plazo del dueño, 14 de entrada). Pasado su ritmo le llega un recordatorio sin descuento, uno por etapa, o queda en Notificaciones si el dueño lo aprueba antes; pasado el ritmo más 15 días, el equipo recibe «Juan (AB123CD) no vuelve hace 35 días, venía cada 15. ¿Lo recontactás?» con **Mandar promo**, **Escribirle** y **Ya vino / descartar**; a los 90 días pasa a perdido y sale de los avisos. Cada local sigue a sus clientes con sus propios lavados, plazos y textos, pero los días se cuentan desde la última visita a cualquiera de los dos: el que lavó hace poco en un local está al día en los dos, ningún local le manda recordatorio ni lo pone para recontactar, y si vuelve a cualquiera de los dos, los avisos del seguimiento de los dos se cierran *(nuevo 2026-12-14, S36; Tomás: «No: si lavó en cualquier local, está al día»)*; lo automático espera si al cliente le llegó otro mensaje de venta de cualquiera de los dos locales en los últimos 7 días o si tiene un premium por ofrecer. El que pidió la baja queda afuera. Si vuelve o reserva por WhatsApp, el seguimiento se corta. Finanzas y el reporte de las 21 dicen «Hoy hay N clientes para recontactar» (el reporte, de los dos locales), y Finanzas, de los recontactados en 30 días, cuántos volvieron y lo que facturaron (cada local lo suyo). Los plazos, los dos textos y si el recordatorio sale solo se cambian en Ajustes → Seguimiento.
17. Cada local tiene su WhatsApp (S32). La primera vez se elige el local en «¿En qué local estás?», con los pendientes y los clientes de cada uno, que son los mismos que se ven adentro; al recargar sigue en ese local, y «Cambiar de local» vuelve a preguntar. Un mensaje al número del Local 2 reserva en el Local 2 (si el cliente nombra el otro local, «en el local 1», reserva ahí, con los cupos de ese local) y su chat aparece solo en las conversaciones del Local 2. Un cliente que fue a los dos aparece en la lista de cada uno, con el historial de ese local. Un precio cambiado en un local no cambia lo que cobra el otro. La promo y el mensaje libre de un local les llegan solo a sus clientes; la baja pedida en cualquiera de los dos frena los mensajes de venta de los dos. El reporte de las 21 sigue siendo un solo mensaje con los dos locales y el total.

18. En Ajustes → Servicios del Local 2, «Lavado de motos» a $18.000 se ofrece al cargar un auto en el Local 2 y se cobra a ese precio (Por cobrar y el aviso de listo dicen «Lavado de motos: $18.000»); el Local 1 no lo ofrece. Un nombre vacío o repetido no se guarda y dice por qué. Intermedio dejado de ofrecer en el Local 1 no aparece al cargar ahí, sigue en el Local 2 y el historial lo sigue nombrando; se vuelve a ofrecer con un toque. El último servicio que se ofrece en un local no se puede dejar de ofrecer. Lo mismo para los adicionales, que sí pueden quedar todos sin ofrecer. Un servicio nuevo nunca avisa que venció la cera. *(Nuevo 2026-12-14, S37.)*
19. Una reserva sigue pendiente hasta que pasa su día. Al adelantar el reloj más allá de ese día, si el cliente no lavó ese día en el local de la reserva, la reserva deja de estar pendiente y el equipo de ese local (solo ese) recibe «No vino a su reserva»: «Juan (AB123CD) había reservado para el sábado 12/12 a las 10:00 y no vino.», con **Escribirle** (abre su conversación en ese local; cuenta como recontacto) y **Cerrar**. Si lavó ese día en ese local, la reserva se cierra sola, sin aviso. Después de no venir vuelve al seguimiento desde su última visita, pero mientras el aviso está abierto el seguimiento no le suma otro aviso ni le manda el recordatorio. *(Nuevo 2026-12-14, S31: Ezequiel vio «Una reserva para el 19/12 sigue como pendiente el 29/12, sin ningún aviso».)*
20. «Ir a las 21 hs» termina los autos que seguían lavando a la hora que tarda su servicio después de entrar (tradicional 30 minutos, intermedio 40, premium 50, super premium 60, uno creado por el dueño 45), nunca después de las 21 ni antes de entrar; el aviso al cliente y «Para retirar» dicen esa hora, no la del clic. *(Corregido 2026-12-14, S31: antes quedaban todos «listo 17:46», la hora del clic.)*

21. Cupos por local y por turno (S2; decidido con Tomás en `odd/tasks/cupos.md`). Cada local tiene en Ajustes → Agenda su horario (de 9 a 19 de entrada), los días que no abre (el domingo) y los autos por turno (3), con turnos de 1 hora: «9:37» cae en el de las 9. Un turno lo ocupan sus reservas y los autos cargados en esa hora sin reserva; el que reservó y llega cuenta una vez: al cargar su auto ese día en ese local, su reserva queda «llegó». El que no vino libera el lugar cuando pasa su turno (al día siguiente sigue saliendo «No vino a su reserva»). Si el turno pedido está lleno, el bot no confirma y ofrece el otro local a la misma hora: «A las 10 ya estamos completos en Local 2. En Local 1 hay lugar a las 10, ¿te sirve?»; si los dos están llenos, el próximo turno libre de su local: «A las 10 ya estamos completos en Local 2 y en Local 1. ¿Te sirve a las 11?». Un «sí» confirma lo ofrecido: el chat sigue en el WhatsApp al que escribió y la reserva y su aviso van al local donde viene («Viene el martes 15/12 a las 18:00 a Local 1 (escribió al WhatsApp de Local 2). Queda 1 lugar a las 18.»). Un día cerrado no se reserva («El domingo 13/12 estamos cerrados. ¿Qué otro día te queda bien?»), ni una hora fuera del horario de ese local. En Mostrador, «Agenda de hoy» muestra cada turno que queda con su ocupación (`18:00 · 3/3 Completo`) y quién reservó (llegó, falta o no vino); los que pasaron, plegados. Bajar el cupo no cancela reservas. La semilla trae hoy el turno de las 18 lleno en el Local 2 y una reserva a las 18 en el Local 1. *(Nuevo 2026-12-15, S2/T8.)* Los días que arma «Pasar 15 días» respetan la agenda de cada local: los autos sin reserva entran en su turno si hay lugar, después de las reservas de ese día; si no, en el próximo turno libre, y si no queda ninguno ese día no vienen. Ningún turno queda en «Sobrecupo» por los datos de ejemplo; solo si el dueño baja el cupo con reservas ya tomadas. *(Corregido 2026-12-15, T9.)*

22. Conversaciones con historia (S9). Cada chat de la semilla cuenta lo que pasó con ese cliente, en orden y a su hora: el aviso de listo de sus últimos lavados a la hora en que quedó listo, el recordatorio del seguimiento (a distintas horas, no todos a las 11:00), «Traé tu auto» a los perdidos, lo que contestó cada uno y la respuesta del bot al minuto (los que reservaron anoche, los que volvieron después del recordatorio, algunos «Gracias»). La lista va del último mensaje al más viejo («17:12», «ayer», «jueves», «28/11») y marca con un punto y «Espera respuesta» los chats donde el último mensaje es del cliente o el bot se lo pasó al encargado y nadie contestó; arriba dice cuántos esperan. El encargado le contesta ahí mismo («Espera al encargado» → **Contestar**) o desde Notificaciones, y deja de esperar. En el Local 1 quedan tres flujos completos: Paula (recordatorio sin contestar) escribe «Sábado a la mañana en el local 2» → «¡Listo! Te espero el sábado 12/12 a las 10:00 en Local 2. 🙌» y el aviso con el cupo va al Local 2 (si ese turno está lleno, ofrece el Local 1); Vanina preguntó «¿Hacen limpieza de tapizado?» (el bot le contestó con el Intermedio y el Premium) y después «¿Y arreglan rayones?», que espera al encargado *(T9)*; Lucía recibió «Traé tu auto» y con «BAJA» queda sin promos en los dos locales: «Listo, no te mando más promos. Cuando traigas el auto te aviso igual que está listo.». *(Nuevo 2026-12-15, S9/T5; las fechas son con la semilla del martes 8/12.)*

En la demo, "WhatsApp" en estos criterios es el simulado.
