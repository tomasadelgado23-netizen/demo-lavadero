# Lavadero — Reglas de la demo

@~/dev/coconut/CLAUDE.md
@interno/cliente-y-propuesta.md

> El primer import trae la metodología de COCONUT; el segundo, lo del cliente y
> los números de la propuesta, que **no van al repo** (`interno/` está en
> `.gitignore`). **Si falta alguno de los dos, no hay error: simplemente no
> carga.** Ante una regla o un dato que no aparece, verificá que el archivo exista.

## Qué es esto

Una **demo de venta** de COCONUT para el rubro **lavaderos de autos** con más de
un local. Le avisa por WhatsApp al cliente que el auto está listo (el piso) y
además lo hace volver, arma la base de clientes y le cuenta al dueño cómo van sus
locales (el diferencial).

**Etapa: demo. No hay piloto pago.** Regla número uno de COCONUT: demo vendible
antes que producto. La demo puede crecer con todo lo que el cliente pidió, siempre
con datos ficticios y sin base, cuentas ni integraciones pagas. Eso último se
construye solo con un piloto pago firmado; si aparece un pedido así, nombrá la
regla para que la decisión sea consciente.

**No es un sistema de gestión de lavaderos.** De esos ya hay al menos ocho en
Argentina, baratos. COCONUT es implementador y pegamento: WhatsApp, recordatorios,
promos y reportes encima de lo que el lavadero ya usa.

**Fuente de verdad:** `spec/SPEC.md`. Si el código y el spec discrepan, se corrige
uno de los dos en el mismo movimiento.

### Qué va en cada lado

| Qué | Dónde |
|---|---|
| Reglas del rubro y de la demo | este archivo |
| Alcance, flujo y criterios de aceptación | `spec/SPEC.md` |
| Lo que se sabe del cliente, precios, riesgos comerciales, preguntas | `interno/` (solo local) |
| Dirección visual | `.impeccable.md` |
| Avance y decisiones | `odd/tasks/demo-lavadero.md` |
| Cómo mostrarla | `docs/guion-demo.md` |

## Lo que no se construye

- Conciliación bancaria, comisiones, sueldos, inventario, POS. La caja del día
  (cobro por medio, gastos y cierre) sí entra a la demo: es lo que más le importa
  al dueño (decisión de Tomás, 2026-12-10).
- Colas en tiempo real, membresías con cobro y la agenda de turnos: no hacen por
  turno. Vuelve a no construirse: sin turnos ni reservas (del bot o a mano). Queda el cupo como autos lavándose a la vez por local,
  con «Esperando»; el lugar se libera con «Listo» (decisión de Tomás, 2026-12-15, S13 y S16 en
  `odd/tasks/ajustes-revision-1412.md`; deja sin efecto la de `odd/tasks/cupos.md`).
- Facturación de ARCA propia: si hace falta, se conecta un servicio existente.
- Gestión del taller: es otro negocio. Para eso existe Meca.
- El asistente que contesta solo (consultas, saludo, gracias, pase a persona):
  agregado a futuro. En la demo el WhatsApp es para avisos y promos; lo que el
  cliente contesta lo lee y lo contesta el encargado desde su WhatsApp (decisión de Tomás,
  2026-12-15, S14: «solo PROMOS nomas […] no va a responder el bot»).
- Conversaciones en pantalla (chat con cada cliente, respuestas simuladas,
  contestar desde la demo): se sacaron (S22, «sacar conversaciones»). Lo que sale
  se abre en el WhatsApp propio con **Abrir en WhatsApp**.
- Leer un cuaderno viejo desde una foto: fase 2.

## Tres usuarios

| Quién | Qué hace | Qué necesita |
|---|---|---|
| Encargado | Carga patente, teléfono y servicio; toca **Listo** | Menos de 30 segundos. Lo usa sobre todo en la computadora del local; el celular es secundario |
| Cliente | Recibe el aviso, el recordatorio y la promo; si contesta, lo lee el encargado | Que no suene a robot: le contesta una persona |
| Dueño | Recibe el reporte de las 21; es quien decide la compra | Ver los locales juntos sin abrir un sistema |

## Reglas duras de esta demo

- **Solo datos ficticios.** El negocio es "Lavadero", con Local 1 y Local 2.
  Nada del cliente real en el código, los tests ni las capturas.
- **Nadie le contesta solo al cliente** (S14). Lo que escribe queda guardado en
  su chat (no se muestra, S22) y lo contesta el encargado desde su WhatsApp. La
  BAJA tampoco se da sola: avisa al encargado, que toca «Dar de baja».
- **Los números se calculan, nunca se escriben.** Todo importe, conteo o
  comparación que se muestra sale de los lavados cargados, incluido el que se
  agrega en la reunión.
- **Solo factura lo terminado.** Un auto que se está lavando no suma.
- **Lo que se promete se cumple.** Si la promo dice 15%, el próximo lavado de ese
  cliente sale con 15% menos.
- **El que pide la baja no recibe más promos** una vez que el encargado la da. El
  aviso de auto listo sí: es del servicio que pagó.
- **La simulación se dice.** La pantalla rotula que el WhatsApp es simulado. No se
  le da a entender al dueño que ya está conectado.
- **Ningún precio de COCONUT en la pantalla.**

## Cómo está hecho

Next.js 16 + React 19 + Tailwind 4 + TypeScript estricto. **Sin base, sin login y
sin claves**, a propósito: no hay datos reales que cuidar.

- `lib/` decide y `components/` muestra. `lib/` es puro: recibe un `Estado` y
  devuelve otro. Todo lo que tenga una regla de negocio va ahí, con test.
- `lib/acciones.ts`: lo que pasa en el lavadero (cargar, listo, promo, reloj).
- `lib/bot.ts` y `lib/interprete.ts`: lo que llega del cliente. Se guarda en su
  chat (no hay chats en pantalla, S22) y, si pide la BAJA, le deja el aviso al
  encargado. No contesta (S14).
- `lib/mensajes.ts`: todos los textos de WhatsApp, en un solo lugar.
- `lib/semilla.ts`: los datos de ejemplo, relativos a la fecha de hoy.
- `lib/almacen.ts`: guarda el estado en `sessionStorage`, para que recargar la
  página o abrir la cámara no borre la demo.

**El reloj es de la demo, no del sistema** (`estado.ahora`). Es hora de pared
guardada como si fuera UTC: se formatea siempre con `timeZone: "UTC"`. No uses
`Date.now()` ni la zona del navegador dentro de `lib/`.

**Plata:** pesos enteros en `number`. Si esto pasa a producto, se copia
`lib/dinero.ts` de Meca.

De **Meca** se toma código de dominio probado (`lib/patente.ts`), nunca la
interfaz. El simulador de WhatsApp y el adaptador de Kapso de referencia están en
`~/dev/demo-concesionarios/src/asistente/`.

### Si hay piloto

WhatsApp por Kapso con la API oficial y un solo número; base de datos con
`tenant_id` y RLS. El asistente que contesta es un agregado a futuro, aparte del
piloto de promos (S14): si se suma, LLM para interpretar (los textos y los
números siguen saliendo de `lib/`). Si el lavadero ya usa un sistema, se lee de ahí en vez de cargar dos veces.

## Skills de este proyecto

Cargalas con `Skill` **antes** de trabajar en lo que cubren.

| Cuándo | Skill |
|---|---|
| Siempre | `personal-workflow`, `karpathy-guidelines` |
| Pantallas nuevas | `unslop`, `frontend-design`, `ui-ux-pro-max`, `emil-design-eng` |
| Componentes React y Next | `vercel-react-best-practices` |
| Textos de pantalla y de WhatsApp | `clarify` |
| Celular, 360 px | `adapt` |
| Datos raros y textos largos | `harden` |
| Antes de mostrarla | `unslop` (auditoría de señales de IA), `polish`, `web-design-guidelines` |
| Cortar commits | `work-unit-commits` |
| Antes de comprometer alcance o precio | `premortem` |
| Solo con piloto pago | `supabase-postgres-best-practices`, `better-auth-best-practices`, `claude-api` |

## Flujo

- ODD con TDD: RED observado → GREEN → REFACTOR. Runner: `npm test`.
- `npm run verificar` (typecheck, lint y tests) en verde antes de cada commit.
- Pantalla tocada, pantalla mirada: captura a 1440 px y a 1366×650 (notebook), que es donde se usa. A 360 px, que no se rompa.
- Rama `tomas/...`, commits en español, en presente, sin prefijo ni atribución de IA.
- Código, comentarios y documentos en español.
