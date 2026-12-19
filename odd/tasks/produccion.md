# Lavadero en producción

El cliente cerró: la demo pasa a ser el sistema real de los dos locales. Rama `tomas/produccion`.
Stack (el mismo de TRAIN): Next 16 + Neon (Postgres) + Drizzle + Better Auth + Vitest con PGlite + Vercel. WhatsApp por Kapso, más adelante.
Neon: proyecto `lavaderosi` (`patient-field-37039789`, aws-sa-east-1, org Tomas), ramas `main` (producción) y `dev`.

## Specs

S1 — «Hay que colocarlo FUNCIONAL, hace un plan para que quede en perfectas condiciones»: los datos se guardan en un servidor y no se pierden al cerrar la pestaña; los equipos de los dos locales y el celular del dueño ven lo mismo.
S2 — «Hacelo en neon a la base de datos»: Postgres en Neon con Drizzle. Las migraciones se generan en el repo y se aplican a Neon solo con OK explícito de Tomás. Nunca conectarse a la base de producción desde local.
S3 — Login real: usuarios con mail y clave (Better Auth) con rol dueño o encargado de un local. Reemplaza la clave de demo. El servidor solo le entrega a cada encargado los datos de su local (clientes compartidos, como hoy).
S4 — Internet «Se corta a veces»: sin conexión se sigue cargando autos, cobrando y cerrando caja; las acciones quedan en cola en el equipo y se mandan solas al volver, sin duplicarse. Se ve «Sin conexión · N pendientes».
S5 — Sin demo: reloj real (America/Argentina/Cordoba), sin barra de demo, sin datos inventados, sin bot simulado. El cierre de las 21 hs corre solo todos los días.
S6 — «la planilla de clientes»: importar clientes (nombre, teléfono, modelo/patente) desde la planilla del cliente (`~/Desktop/12 DICIEMBRE 2026.xlsx`). Datos reales: nunca se copian al repo; el importador los lee al correr.
S7 — WhatsApp por Kapso («lo de la api usamos KAPSO … recorda que esto todavia no»): queda para después. Mientras tanto, el aviso sale por wa.me (se abre WhatsApp con el texto escrito).
S8 — Puesta en marcha: Sentry, dominio, app instalable, restauración de Neon probada, piloto Local 1 y después Local 2.

## Decisiones técnicas

D1 — Las reglas del negocio ya existen como funciones puras sobre `Estado` (`lib/`, 556 tests). Se conservan: cada acción del usuario pasa a ser un **comando serializable** `{ id, tipo, datos, hora, local, usuario }` que se aplica con la misma función en el equipo (al instante) y en el servidor (la verdad). El servidor guarda la lista de comandos en orden (`acciones`, con `id` único: reenviar no duplica) y una instantánea del `Estado` cada tanto. Los equipos traen lo nuevo desde su último número.
D2 — Aislamiento por local en una sola capa del servidor (como TRAIN): el servidor decide qué comandos acepta según el rol y qué parte del `Estado` le devuelve a cada encargado. Tests con PGlite y dos encargados.
D3 — Conexión a Neon y Better Auth se arman en el primer uso (no al importar), para que `next build` ande sin `DATABASE_URL`. El esquema de auth se testea contra `getSchema` de la versión instalada. Nunca spreadear datos del usuario en `.values()`/`.set()`.
D4 — Las credenciales no las escribe el agente: Tomás genera `.env.local` con `neonctl connection-string dev --project-id patient-field-37039789 --pooled` y carga las variables de producción en Vercel.

## Preguntas abiertas

Q1 — Resuelta (L5): la patente sigue obligatoria al cargar un auto. Para S6, los clientes de la planilla se importan por teléfono y nombre; la patente y el modelo se guardan solo cuando la planilla los trae de forma reconocible.

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S2, S3 (base) | worker: Drizzle + Neon + Better Auth + tablas + PGlite | 8723cc0 |
| T2 | S1, S4 (base) | worker: comandos serializables en lugar de `hacer(fn)` | 8d6948b |
| T3 | S1, S3, S4 | servidor de comandos + cola sin internet + sincronización | |
| T4 | S3 | login real en lugar de la clave de demo | |
| T5 | S5 | sacar la demo + cierre automático | |
| T6 | S6 | importador de la planilla | |
| T7 | S8 | Sentry, dominio, PWA, migración a Neon con OK, piloto | |
| T8 | S7 | Kapso (después) | |

## Log

L1 — Tomás: «Y temo decirte que CERRARON!! Hay que colocarlo FUNCIONAL, hace un plan para que quede en perfectas condiciones».
L2 — Respuestas: WhatsApp «Arrancar con wa.me y después automático»; internet «Se corta a veces»; datos «Sí, una planilla (Excel/Sheets)»; cuentas «Nuestras, y se lo cobramos en el abono».
L3 — Tomás: «Hacelo en neon a la base de datos, y lo de la api usamos KAPSO, me extraña que no veas todos mis proyectos, y no creo que tarde tantas semanas, vos trabajas rapido y con la metolodiga gentle».
L4 — Tomás: «creala en mi cuenta, tenes la api de NEON ya. en otro proyecto creo fijate. y de kapso tambien (recorda que esto todavia no) la planilla de clientes esta en esta folder». Proyecto Neon creado con `neonctl` ya autenticado; rama `dev` creada. Escribir `.env.local` lo bloquea la política de seguridad (D4). La planilla está en el Escritorio (`interno/reunion-2026-12-10.md`).
L5 — Q1 patente: Tomás eligió «Patente obligatoria».
L6 — T1+T2: revisión nativa rechazada por tamaño (`lens_context_budget_exceeded`, pesa el lockfile y el snapshot de Drizzle). Verificador independiente: sin defectos bloqueantes; `aplicar` ignora `comando.local` (un encargado de L1 puede tocar L2 si el servidor no deriva el local de `datos` y de las entidades referenciadas) → requisito de T3, pasado al worker. Para T4: desactivar el registro público (`disableSignUp`) y crear usuarios desde el servidor; `baseURL`/`trustedOrigins` y `BETTER_AUTH_URL`/`BETTER_AUTH_SECRET` en Vercel.
