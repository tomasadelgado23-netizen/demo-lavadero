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
