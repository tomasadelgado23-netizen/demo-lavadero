# Cambios de la reunión con el lavadero (16/12/2026)

Fuente: spec «Cambios pedidos por el lavadero en la reunión con Ezequiel», aprobado por Tomás con «con todo».
Rama `tomas/reunion-1612`. La app es una demo: el estado vive en el navegador (`lib/almacen.ts`), no hay servidor.
Contrato compartido ya escrito (tipos opcionales): `lib/tipos/basicos.ts` (`Lavado.modelo/salida/secado/detailing/avisado`, `cobro.cuenta`, `Gasto.tipo`) y `lib/tipos/local.ts` (`DatosLocal.cupos`, `Estado.cuentas`).

## Specs

S1 — Secado (3.1). «Agregar etapa **secado** después de lavando para liberar lugares de lavado». «Flujo: `esperando` → `lavando` → `secado` → `listo / para retirar`.» «Motivo: suelen tener 4 o 5 autos lavando y los pasan a secado». Aceptación: «Un auto pasa de `lavando` a `secado` y de `secado` a `listo`, mostrando en cada columna solo los autos de esa etapa.»
- Supuesto aprobado: pasar a secado libera el lugar de lavado y hace entrar al que espera (como hoy hace «Listo»). Si secado está lleno, el auto sigue ocupando lavando: el botón avisa que no hay lugar (decisión de Tomás).

S2 — WhatsApp opcional (3.2). «Hoy es obligatorio; piden poder elegir si enviar o no el WhatsApp porque hay clientes que esperan en el local». Aceptación: «Al marcar `listo` se puede elegir si enviar o no el aviso de WhatsApp.»
- Supuesto: «Listo» ofrece dos acciones: «Listo y avisar» y «Listo sin avisar». Vale para lavado y detailing.

S3 — Detailing (3.3). «Sección aparte porque un auto puede quedarse 1 a 3 días (hoy tienen 1 lugar)». «Mostrar fecha de ingreso y conteo de días transcurridos». «Al marcar "listo", avisar al cliente». Aceptación: «Detailing tiene su sección con fecha de ingreso y días transcurridos.»
- Decisión de Tomás: pestaña/pantalla aparte. Supuestos: se carga con el mismo formulario (marcando detailing), se cobra igual que un lavado (servicio «Detailing» del catálogo), tiene su cupo (1 por defecto); con el cupo lleno queda esperando en la sección. Al pasar el día no se cierra solo.

S4 — Cupos por etapa (3.4). «Capacidad aproximada mencionada: 4 o 5 en lavando, 4 en secado (en boxes, a veces autos afuera), unos 8 o 9 en proceso en total». «Piden cupos para lavando, secado y detailing; si está lleno, el auto queda en espera». Aceptación: «Cada etapa con cupo muestra cantidad actual y cupo máximo.»
- Supuesto: cupos por local, editables en Ajustes. Por defecto lavando 5 (`lugares`), secado 4, detailing 1.

S5 — Hora de salida (3.5, prioridad alta). «Al ingresar el auto, cargar la hora a la que el cliente quiere retirarlo». «Lista ordenada por hora de salida para organizar qué auto entra primero». «el cliente remarcó que es muy importante para su logística». Aceptación: «Al cargar un auto se puede ingresar hora de salida y modelo, y existe una vista ordenada por hora de salida que muestra el modelo.»
- Decisión de Tomás: opcional. Supuestos: se ve en las tarjetas; los autos sin hora van al final; la cola de espera entra por hora de salida (el que se retira antes entra primero) y, sin hora, por orden de llegada. Una hora ya pasada se marca atrasada.

S6 — Modelo (3.6). «Cargar el **modelo** del auto (ej. "Mobi", "Gol", "Corolla") como texto libre, sin desplegable fijo, porque el equipo los identifica por modelo y no por patente».
- Supuesto: se muestra en las tarjetas junto a la patente y se puede buscar donde hoy se busca por patente.

S7 — Transferencias por cuenta (3.7). «Tienen 2 o 3 cuentas (mencionan Santander) y piden subdividir las transferencias por cuenta para controlar que coincidan».
- Supuestos: las cuentas se editan en Ajustes (por defecto «Santander» y «Mercado Pago»). Al cobrar con transferencia se elige la cuenta. Caja y Finanzas muestran el total de transferencias desglosado por cuenta.

S8 — Gastos diarios y costos fijos (3.8). «En Caja, diferenciar gasto diario (ej. agua, gaseosas) de costo fijo (ej. luz, adelantos de sueldo)».
- Supuesto: al cargar un gasto se elige «Del día» o «Costo fijo» (por defecto del día). Caja y Finanzas muestran los dos subtotales. Las categorías actuales siguen.

S9 — Imprimir el resumen de caja (3.9). «Botón para imprimir una hoja diaria con los datos clave del cierre de caja para archivarla».
- Supuesto: «Imprimir» en Caja abre la impresión del navegador con una hoja limpia: negocio, local, fecha, autos lavados, ingresos por medio (transferencias por cuenta), gastos del día y costos fijos, efectivo esperado, contado y diferencia, y lugar para firma.

S10 — Clave y separación por local (3.10). «Vista para distinguir Local 1 y Local 2 con clave para dueño o encargado elegido; un local no debería ver todo lo del otro».
- Supuestos: dos roles. Dueño: ve los dos locales y Finanzas. Encargado: entra con la clave de su local y solo ve y elige su local; no ve Finanzas ni lo del otro local. Claves editables por el dueño en Ajustes (demo: dueño 1234, Local 1 1111, Local 2 2222). Es protección de demo: los datos viven en el navegador, no es seguridad real; para producción hace falta servidor y login.

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1, S2, S4, S5, S6 | worker A (Mostrador) + pestaña Cupos montada inline | 7d26247 |
| T2 | S7, S8, S9 | worker B (Caja/Finanzas) | 526375e |
| T3 | S3 + resto de S6 (modelo en búsqueda de Clientes) + cierre del día con secado/salida | worker | fc7b4d0 |
| T4 | S10 | worker + verify independiente + fix inline | 84dbf8f, 1667f3f |
| T5 | todas | recorrida en navegador + arreglos visuales | 7e118b4 |

## Log

L1 — Pedido de Tomás (16/12/2026): «claudito, tuvimos reunion con el lavadero y entro! asique te paso el SPEC de cambios a hacer» + el spec completo «Spec — Cambios pedidos por el lavadero en la reunión con Ezequiel (16/12/2026)» (secciones 1 a 7, citadas en S1–S10).

L2 — Respuestas de Tomás: alcance «con todo, revisalo bien y aprobalo y arranca con todo»; detailing «Pantalla/pestaña aparte»; hora de salida «Opcional»; secado lleno «Sigue ocupando lavando».

L3 — Fuera de alcance según el spec: cobro integrado, envío masivo de promos, cambios adicionales. Temas comerciales (§5) no son desarrollo.

L4 — T1+T2: `npm run verificar` exit 0 (58 archivos, 508 tests). Assess de 8513afb..7d26247: riesgo medio, revisión no debida. Pendientes heredados a T3: `buscarClientes` no busca por modelo; `lib/acciones/cierre.ts` cuenta secado como lugar de lavado y ordena la espera solo por llegada.

L5 — T4: verify independiente encontró que Entrar mostraba la clave editada del dueño (un encargado podía entrar como dueño). Arreglado con `pistaDeClaves` (RED→GREEN). Revisión nativa bloqueada: falta modelo para `review-risk`/`review-reliability` en el ruteo de agentes.

L6 — T5: recorrida en navegador (escritorio y 360 px) de S1–S10; arreglados botones cortados, «N de M» partido, desborde por modelo largo, botones de cuenta cortados, panel de aviso oculto en el celular y claves desbordadas en Entrar. `npm run verificar`: 61 archivos, 546 tests. Abierto para Tomás: adicional «Detailing» duplicado con el servicio; «Reiniciar» disponible al encargado.
