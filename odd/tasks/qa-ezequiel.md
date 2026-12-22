# QA de Ezequiel (23/12)

Correcciones pedidas por el QA de Ezequiel sobre producción antes de usarlo con gente real. Rama `tomas/qa-ezequiel`.

## Specs

S1 — «Pantalla rota al marcar "Listo sin avisar" (reproducido 2 de 2). Carla (recepcionista) pasa un auto de Secado a Listo y elige "Listo sin avisar". Esperaba volver a Inicio con el auto en Para retirar; el cambio se guarda en el servidor, pero el navegador tira "This page couldn't load" y obliga a recargar a mano. Pasó con QA 101 AA y QA 102 AA.»
S2 — «No se puede cancelar ni borrar un auto cargado por error, ni volver una etapa atrás. Carla carga mal un auto, o el cliente se va antes de lavar, o aprieta Secado antes de tiempo. Esperaba poder anular el lavado o retroceder una etapa; no existe ningún botón para borrar autos ni clientes en Inicio, Detailing ni Clientes, así que el auto queda clavado en "Falta cobrar" o en cola para siempre. Agregaría una acción de anular/cancelar lavado (con confirmación) y volver a la etapa anterior.»
S3 — «Transferencia sin cuentas cargadas cobra directo en un clic. Carla toca Transferencia cuando todavía no cargaron cuentas en Ajustes. Esperaba un aviso de que no hay cuentas o que la frene; cobra igual sin elegir destino.»
S4 — «El selector de locales marca "Pendientes 0" aunque haya autos para retirar. … Esperaba ver los autos activos o sin cobrar; dice Pendientes 0 en Local 1 incluso con autos en Para retirar y en Detailing.»
S5 — «Corregir una patente duplicada borra el celular. Carla carga por error una patente que ya está adentro, el sistema la frena bien, y cuando corrige la patente le vacía el campo del teléfono. Que conserve el teléfono ya escrito.»
S6 — «Las promos no aclaran en el cobro que solo aplican a autos nuevos. Marcos activa una promo de 20% "Un día" y va a cobrar un auto que ya estaba adentro. Sigue pidiendo el total sin descuento y sin ninguna aclaración en el cobro (solo lo dice en la pantalla de Promos). Conviene aclararlo o permitir aplicarla al cobrar.»
S7 — «"Resumen de las 21" dice "Así cerró el martes" a las 18 hs. Si el dueño lo mira a mitad del día parece que ya cerró. Pondría "Así va el martes" hasta las 21 hs.»
S8 — «Ajustes > Servicios: el texto de "Qué incluye" aparece cortado dentro del campo (Lavado y butacas, o lavado y c…).»
S9 — «Celular (390×844): en Caja, la barra fija de abajo ("Efectivo en caja" + "Cargar gasto") tapa parcialmente el último movimiento visible hasta que scrolleás.»
S10 — «Sospecha (la vi una sola vez): la primera vez que entré a Finanzas > Semana mostró Gastos $0 hasta que recargué con F5.»

Decisiones: S2 anular deja el lavado marcado como anulado (no se borra: queda en el historial y sale de Caja, Finanzas y las colas); un lavado cobrado se anula después de deshacer el cobro. Volver etapa: secado → lavando, listo → secado (o lavando si nunca pasó por secado), lavando → esperando no. S3 con cero cuentas, Transferencia pide confirmar «No hay cuentas cargadas. ¿Cobrar igual sin cuenta?» y ofrece ir a Ajustes. S6 se aclara en el cobro (no se aplica la promo a autos ya cargados).

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1, S5, S7, S8, S9, S10 | worker A (reproducir en navegador) | |
| T2 | S2, S3, S4, S6 | worker B | |

## Log

L1 — QA de Ezequiel pegado por Tomás (texto completo citado en S1–S10). Datos de prueba en producción marcados «QA» (4 autos y 4 clientes en Local 1); se limpian el día antes de instalar.
