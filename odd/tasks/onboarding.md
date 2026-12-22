# Instalación en el lavadero

Preparar la visita de instalación: usuarios manejados desde la app, guía para el encargado y recuperación de la base probada. Rama `tomas/usuarios`.

## Specs

S1 — «Pantalla de usuarios y "cambiar mi clave": con varias personas entrando, no conviene que cada clave olvidada dependa de mí.» El dueño da de alta, de baja y cambia el rol de los usuarios desde la app, y puede restablecer la clave de un usuario. Cada usuario cambia su propia clave.
S2 — «Una guía de una página para Marcos: cargar un auto, pasarlo a secado, marcarlo listo, cobrar y cerrar la caja.»
S3 — «Probar la recuperación de la base: confirmar que se puede volver la base a un momento anterior si algo sale mal.»

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1 | worker | |
| T2 | S2 | worker | |
| T3 | S3 | inline (neonctl, sin tocar main) | probado 22/12; procedimiento en interno/recuperar-base.md |

## Log

L1 — Tomás: «Si dale» a la propuesta de hacer la pantalla de usuarios y cambio de clave, la guía para Marcos y la prueba de recuperación antes de la visita.
L2 — T3: rama `prueba-restauracion` creada desde `main` al 2026-12-22T14:00:21Z (2 min antes del alta de Ezequiel): 2 usuarios y sin Ezequiel; `main` siguió con 3 usuarios y 3 acciones. Rama borrada.
