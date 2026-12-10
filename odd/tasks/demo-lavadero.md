# Demo lavadero

Objetivo: demo de venta simple para un lavadero con dos locales, más el `CLAUDE.md` con el contexto.
Rama: `tomas/demo-lavadero` · Entrega: https://demo-lavadero.vercel.app · Runner: `npm test` (`vitest run`).

## Specs

- **S1 — Contexto.** "crea un CLAUDE MD con todo el contexto".
- **S2 — Demo.** "la idea es crear un DEMO para mostrarsela simple a el y vendersela". Criterios 1 a 9 de `spec/SPEC.md` §4.
- **S3 — Referencia.** "podes tomar referencia algunas cosas de MECA si es necesario".
- **S4 — Skills.** "Utiliza TODAS LAs skills necesarias, explora BIEN las skills que uso en todos los proyectos".
- **S5 — Servicios reales.** "arranca por lo otro del excel": los servicios y adicionales que usa el lavadero (tradicional, intermedio, premium, super premium; motor, chasis, recarga de matafuego). Precios inventados del mismo orden (regla de datos ficticios). El descuento prometido se aplica al total.
- **S6 — Buscar por teléfono.** Si el encargado escribe un teléfono que ya vino, la pantalla muestra quién es y con qué patente, y la completa con un toque.
- **S7 — Notas del cliente.** Una nota por cliente ("sin siliconas", "no tocar baúl") que se carga con el auto, queda guardada y se ve en el auto adentro y en la próxima visita.
- **S8 — Finanzas.** «entran con la demo, para vendersela» y «segui». Del pedido del cliente: saber al final del día cuánto es efectivo y cuánto transferencia, a cuál de sus 2 o 3 cuentas entró, los gastos y el balance diario. En la demo: al cobrar un auto listo se elige efectivo o la cuenta; se cargan gastos por local; el cierre del día por local y de los dos juntos sale calculado (por medio, gastos, efectivo en caja, por cobrar); el dueño lo pregunta por WhatsApp y le llega en el reporte de las 21. Fuera: conciliar contra el banco, pagos mixtos (supuesto: un medio por auto).
- **S9 — Varios autos por cliente.** Del cliente: «podés tener una base de datos de los clientes en los cuales vos tengan su vehículo. Y si tiene más de un vehículo, también estén con ese cliente», «el de la mujer y el de él». El cliente es la persona (el teléfono) con sus patentes; un auto nuevo con un teléfono conocido se suma a esa ficha. La promo llega una vez por persona (resuelve L4).
- **S10 — Recordatorio de premium al administrador.** Del cliente: «este cliente no hace un lavado premium hace [...] tres meses que dura», «un recordatorio a ellos mismos como administradores, para que le puedan decir al cliente y así venderle un premium». Supuesto: la cera dura 60 días. Al pasar ese plazo sin otro premium, aparece un aviso al equipo con un botón para ofrecérselo por WhatsApp. No a quien pidió la baja.
- **S12 — Dirección C en toda la demo.** «el c elegimos, conecta el repo a vercel, y elegi la C e implementale todo a la c». La opción C del canvas (https://claude.ai/artifact/6WSF3AQFHjpTBkegPhRA1Z): grafito oscuro, Geist y Geist Mono, un acento ámbar, hairlines al 8%, pesos 400 y 500. En escritorio, barra lateral con las secciones y los locales con sus autos de hoy. La caja pasa a ser el cierre del día del dueño: efectivo en caja, facturado y autos contra el mismo día de la semana pasada, autos por hora de cada local y cobrado por medio. Todo calculado. El celular a 360 px sigue funcionando.
- **S11 — Notificaciones al equipo.** Del cliente: «que se le puedan enviar notificaciones a los mismos empleados». Supuesto: el panel de avisos del encargado es ese canal (reservas, mensajes que el bot no entendió, premium vencido).

## Tasks

| ID | Specs | Ruta | Estado | Evidencia |
|---|---|---|---|---|
| T1 | S1, S4 | inline | [x] | `CLAUDE.md`, `spec/`, `.impeccable.md`, `interno/` (solo local) |
| T2 | S2, S3 | inline | [x] | `lib/`. RED: faltaban los módulos. GREEN: 85 tests, 13 de ellos de `patente` de Meca |
| T3 | S2 | inline | [x] | `components/`. Recorrido en navegador a 360, 1024 y 1440 px, sin errores de consola |
| T4 | S2 | inline | [x] | `docs/guion-demo.md` y capturas |
| T5 | S5 | inline | [x] | RED: 27 tests caídos por los servicios nuevos. GREEN: `lib/negocio.ts`, `ElegirTrabajo.tsx` |
| T6 | S6 | inline | [x] | `clientesConTelefono` + aviso "Ya vino" en el formulario |
| T7 | S7 | inline | [x] | `Cliente.nota`, se ve en el auto adentro y en Clientes |
| T8 | S8 | inline | [x] | RED: 12 tests de `caja.test.ts`. GREEN: `cobrar`, `cargarGasto`, `cierreDelDia`, pantalla Caja |
| T9 | S9 | inline | [x] | RED: 7 tests de `autos.test.ts`. GREEN: `Cliente.autos`, `Lavado.patente` |
| T10 | S10, S11 | inline | [x] | `avisarCerasVencidas`, `ofrecerPremium`, aviso «Le toca repetir el premium» |
| T11 | S12 | inline | [x] | RED: 5 tests de `cierre.test.ts` (`autosPorHora`, `fechaLarga`, `diaSemana`). GREEN: 121 tests. Tema, barra lateral, cierre del día |

## Log

- **L1 (2026-12-08)** — Pedido original: «te pegue el SPEC que hicimos con GROK para un señopr que necesita un lavadero, crea un CLAUDE MD con todo el contexto y la idea es crear un DEMO para mostrarsela simple a el y vendersela, podes tomar referencia algunas cosas de MECA si es necesario. Utiliza TODAS LAs skills necesarias, explora BIEN las skills que uso en todos los proyectos y si necesitas ayuda o algo del spec con grok lo podemos hacer»
- **L2** — Supuestos, para que Tomás los confirme: WhatsApp simulado en vez de Kapso; reloj adelantado 15 días con un botón; sin factura; interpretación por reglas, sin LLM; dirección visual "chapa y gamuza".
- **L3** — Agregado al spec: BAJA, el descuento prometido se aplica en el próximo lavado, y un enlace `wa.me` para mandar el texto de verdad. El enlace se verificó por su dirección; no se mandó ningún mensaje.
- **L4** — Límite conocido: un cliente es una patente. Alguien con dos autos figura dos veces y podría recibir dos promos. En producto, la persona es el teléfono.
- **L5** — El criterio 1 (menos de 30 segundos) no se cronometró con una persona.
- **L6** — Risk: none. No hay datos reales, login, contratos ni base.
- **L7 (2026-12-08)** — Pedido: «ezequiel de la computadora colocalo en tamaño notebook». Interpretado así: la muestra Ezequiel desde su computadora. Las pantallas de menos de 720 px de alto usan la variante `bajita` de `globals.css`. Verificado en 1366×650 y 1280×600, además de 360 px.
- **L8** — Trampa: `next build` reutilizó un `globals.css` viejo de la caché. Si un cambio de CSS no aparece, borrar `.next` y reconstruir.
- **L9 (2026-12-08)** — Tomás aprobó publicar («dale»). En Vercel, proyecto `demo-lavadero`, desde la CLI y sin repo en GitHub. Flujo probado en la versión pública.
- **L10 (2026-12-10)** — Primera reunión directa con el cliente y su planilla (resumen en `interno/reunion-2026-12-10.md`, solo local). Tomás decidió que las finanzas entran a la demo («entran con la demo, para vendersela»), pero después de esto. Pedido: «arranca por lo otro del excel». Interpretado como S5 a S7. Cliente con varios autos queda para después: hoy un cliente sigue siendo una patente (L4).
- **L11 (2026-12-10)** — T5 a T7: 93 tests en verde (8 nuevos). Probado en navegador a 360 y 1440 px, sin errores de consola: teléfono conocido → "Ya vino", la patente se completa con un toque, la nota vuelve sola; premium + matafuego = $78.000; la nota aparece en el auto adentro. La clave de `sessionStorage` pasa a `v2` porque cambió la forma de `Estado`. Risk: none.
- **L12 (2026-12-10)** — Pedido: «segui». Arranca T8 (finanzas). Se cambia la línea «Caja, conciliación» de `CLAUDE.md` para que diga lo decidido en L10.
- **L13 (2026-12-10)** — T8: 106 tests en verde. Probado en navegador a 360 y 1440 px: cobrar con Mercado Pago mueve el importe de «por cobrar» a la cuenta, el dueño pregunta «¿Cómo cerró la caja?» y recibe el cierre. Supuesto: un medio por auto (sin pago mixto). En el celular, la caja va antes que el formulario de gastos. Clave de `sessionStorage` a `v3`.
- **L14** — Arreglado de paso: el chat y el compositor del dueño compartían la clave `dueno` (error de React en consola, ya estaba antes). Y un test de T5 había quedado comprobando solo «.000» en vez de «$30.000»: `sd` tomó `$3` como grupo de captura. Con `$` en el reemplazo, no usar `sd`.
- **L15** — Risk: none. `pesos()` cambia solo para montos negativos (antes no había); no hay datos reales, login, contratos ni base.
- **L16 (2026-12-10)** — Tomás aprobó publicar («si»). `vercel deploy --prod`; probado en https://demo-lavadero.vercel.app: cobrar $30.000 en efectivo sube el efectivo en caja de Local 1 de $139.500 a $169.500, y el dueño recibe el cierre. Sin errores de consola.
- **L17 (2026-12-10)** — Tomás cambió la regla número uno a «demo vendible antes que producto» (`~/.claude/CLAUDE.md` y `CLAUDE.md`). Pedido: «si» a seguir con lo pendiente de la reunión: S9 a S11.
- **L18 (2026-12-10)** — T9 y T10: 116 tests en verde. Probado en navegador a 360 y 1440 px, sin errores de consola: el teléfono de un cliente con dos autos muestra las dos patentes; tras «Pasar 15 días» aparecen dos avisos de cera vencida y «Ofrecérselo» manda el WhatsApp. Los tests del bot ahora miran solo los avisos de su cliente, porque la semilla trae otros. Clave de `sessionStorage` a `v4`. Risk: none (sin datos reales ni contratos; el cambio de forma de `Cliente` se cubre con la clave nueva).
- **L19 (2026-12-10)** — Pedido: «el c elegimos, conecta el repo a vercel, y elegi la C e implementale todo a la c». Repo conectado con `vercel git connect`; la rama de producción es `main`, así que los push a `tomas/demo-lavadero` dan solo links de prueba. Ruta de T11: inline (sin motivo de escritor: una sola unidad de comportamiento).
- **L20 (2026-12-10)** — T11 hecho. Probado en navegador a 1440, 1366×650 y 360 px, sin errores de consola. Listo hace llegar el aviso y suma al Local 1 en la barra (14 a 15); a las 21 el reporte del dueño dice lo mismo que la pantalla ($915.000, 25 autos). El ámbar queda solo en lo que manda un WhatsApp; cobrar en efectivo deja de ser el botón destacado. Las capturas de `docs/capturas` quedaron con el diseño anterior. Risk: none (sin datos reales, contratos ni base; solo se suman funciones a `lib/`).
- **L21 (2026-12-10)** — Tomás aprobó publicar («si dale»). Push de `tomas/demo-lavadero` y avance de `main` a a77362e sin merge. Vercel publicó desde GitHub; en https://demo-lavadero.vercel.app se ve la opción C, sin errores de consola.
- **L22 (2026-12-10)** — Capturas de `docs/capturas` rehechas con la opción C, contra producción y con sesión limpia: 1440, 1366×650 y 360 px. Nueva: `escritorio-4-cierre.png`. Visto al rehacerlas: en el celular, «Para vos» y los autos adentro quedan debajo de todo el formulario.
- **L23 (2026-12-10)** — Pedido: «si arranca» (punto 1: en el celular el encargado tenía que bajar mucho). En Autos, en el celular: primero el local, después «Para vos» y los autos adentro con Listo, y al final el formulario. Después de cargar, la pantalla sube sola a la lista. En escritorio queda igual. Arreglado de paso: los radios `sr-only` estiraban el documento (la ventana se corría y quedaba una franja vacía abajo); `main` pasa a `relative`. Probado a 360 y 1440 px: documento de 780 px, sin scroll de ventana, sin errores de consola. Risk: none.
- **L24 (2026-12-10)** — Tomás: «el lavadero se va a usar mayormente en la computadora tene en cuenta eso». Corregidos `CLAUDE.md` (encargado y capturas), `.impeccable.md` y el criterio 1 de `spec/SPEC.md`: escritorio primero, el celular tiene que andar pero no manda. Publicado f962105 en producción. Capturas `movil-1`, `movil-2` y `movil-6` rehechas con el orden nuevo. Queda descartado: que en el celular las opciones de Listo se acomoden solas en pantalla.
- **L25 (2026-12-10)** — Pedido: «si» (punto 1: en la notebook, «Cargar auto» quedaba fuera de la pantalla). El formulario entra entero sin bajar: el botón termina en 592 px en 1366×650 y en 1280×600 (antes en 771). Patente y WhatsApp lado a lado, servicios más bajos, adicionales en una fila de tres, la ayuda de la nota pasa al rótulo. En escritorio el local se elige solo en la barra lateral (el selector repetido se oculta) y el botón dice «Cargar en Local N». Guion actualizado (paso 1). Probado a 1366×650, 1280×600, 1440 y 360 px. Risk: none.
- **L26 (2026-12-10)** — Publicado acb66d7 (formulario compacto), verificado en producción: botón a 592 px en 1366×650, sin errores de consola. Capturas rehechas (nueva: `notebook-0-carga.png`). Al rehacerlas apareció un bug del celular: en Clientes el contenido medía 387 px en una pantalla de 360 y cortaba «Ver chat». La grilla de una columna crecía al ancho mínimo de su contenido; con `grid-cols-[minmax(0,1fr)]` mide 360 en Autos, Clientes y Caja. Falta publicarlo y rehacer `movil-4`. Risk: none.
- **L27 (2026-12-10)** — Publicado ae5ef4e en producción. Verificado: Clientes mide 360 px en una pantalla de 360. `movil-4` rehecha. Próximo: Tomás pasa un estudio hecho con Grok.
