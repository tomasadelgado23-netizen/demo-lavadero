# Hora de salida que organiza el día

Construir la dirección elegida en el canvas: `design/hora-salida/05-franja-simple.html`. Rama `tomas/hora-salida`.

## Specs

S1 — Pedido original (reunión 16/12): «Al ingresar el auto, cargar la hora a la que el cliente quiere retirarlo», «Lista ordenada por hora de salida para organizar qué auto entra primero», «Hoy lo llevan aparte en otra computadora; el cliente remarcó que es muy importante para su logística».
S2 — «1. Semáforo en la tarjeta: 🟢 llega · 🟡 justo · 🔴 no llega (calculado con lo que tarda cada servicio)».
S3 — «2. Franja «Próximas salidas» arriba del tablero, en orden, con etapa y semáforo» — en la versión elegida (05): hasta 5 salidas con ícono+hora, patente y modelo, y «+N más».
S4 — «3. Al cargar, sugerir la hora posible («Puede estar 17:40») + botones rápidos 17:00 / 18:00 / +1 h».
S5 — «4. Aviso 30 min antes si el auto todavía no está en Secado» — una línea con «A secado» y el link «Avisar por WhatsApp».
S6 — «5. Hora obligatoria, con botón «Espera en el local»».
S7 — Tomás: «me gusta el 1 pero tiene mucha información» → «si colocale franja simple» (la 05).

Supuestos (cambiables): secado = 15 min, editable en Ajustes → Cupos («Minutos de secado»); semáforo: Llega con ≥ 10 min de margen, Justo entre 0 y 9, No llega si no le da el tiempo; (2026-12-30, Tomás: sin «justo», la hora va en blanco y en rojo solo si no llega); el campo de hora va debajo de Servicio; el link «Avisar por WhatsApp» queda. Los autos ya cargados sin hora siguen andando (la hora obligatoria vale para las cargas nuevas, en la aceptación, nunca en la reconstrucción de lo guardado).

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1–S7 | worker | |

## Log

L1 — Tomás eligió las 5 ideas y «Primero ver pantallas en el canvas de diseño»; luego «me gusta el 1 pero tiene mucha información»; luego «si colocale franja simple».
