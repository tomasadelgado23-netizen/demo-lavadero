# Cupos por local y por turno — propuesta

Spec: `odd/tasks/ajustes-revision-1412.md`, S2. Tomás: «VER TEMA CUPOS». Propuesta para revisar antes de implementar.

## Cómo está hoy

- No hay cupos. Una reserva no ocupa lugar y el bot nunca dice que un local está lleno (`lib/bot.ts:54-80`, `seguirReserva`).
- El horario es uno solo para los dos locales: `ABRE` 9 y `CIERRA` 19 (`lib/negocio.ts:90-92`). Se acepta cualquier minuto, y también el domingo.
- El operador ve cada reserva como un aviso suelto en Notificaciones («Reservó por WhatsApp», con el botón «Visto»). No hay agenda del día.
- Una reserva vencida se cierra al pasar el día: si el cliente no vino, avisa «No vino a su reserva» (PR #7). Lo del 19/12 que seguía «pendiente» el 29/12 ya no pasa.
- Hueco: que el cliente llegó se detecta recién al día siguiente. Cargar su auto ese mismo día no cierra la reserva.

## Propuesta

1. **Agenda por local.** En Ajustes → «Agenda», cada local tiene horario, días cerrados (el domingo, por defecto) y autos por turno. Los turnos son de 1 hora; «9:37» cae en el turno de las 9.
2. **La reserva ocupa cupo.** Una reserva confirmada ocupa 1 lugar en su turno. La ocupación cuenta las reservas activas de ese local.
3. **Local lleno.** El bot no confirma y ofrece el próximo turno libre ese día, o el próximo día abierto: «A las 10 ya estamos completos en Local 2. ¿Te sirve a las 11?». Un «sí» la confirma.
4. **Se libera el cupo** cuando el cliente cancela («cancelar» por WhatsApp o un botón «Cancelar»), o cuando no vino. Cuando llega, la reserva se marca «llegó» en el momento de cargar su auto y el cupo queda usado.
5. **Qué ve el operador.**
   - En Mostrador, «Agenda de hoy»: turno por turno, con la ocupación (`10:00 · 3/4`) y cada cliente marcado como llegó o falta.
   - En Notificaciones, el aviso de reserva dice cuántos cupos quedan en ese turno.
6. **Bajar el cupo** no cancela las reservas que ya hay: marca «sobrecupo».

## Para decidir

1. ¿Turnos de 1 hora? ¿El cupo es el mismo todo el día, o cambia por horario o por día (sábados)?
2. ¿El que llega sin reserva ocupa cupo, o el cupo solo controla las reservas?
3. Si no vino: ¿se libera el cupo cuando pasa su turno, o recién al día siguiente? ¿El bot atiende «cancelar» solo?
4. Si un local está lleno: ¿el bot ofrece el otro local, o solo el próximo turno del mismo?

## Decidido (Tomás, 2026-12-15)

«es 1 hora, para el demo esta bien. el que llega sin reserva cuenta CUPO (disponibilidad de los que lavan). se libera si no viene. si se llena el bot ofrece otro local, de todas maneras recorda que es la DEMO, concentrate en mostrar que sea funcional para venderla y que le sirva»

- Turnos de 1 hora, con el mismo cupo todo el día.
- El cupo es cuánta gente hay para lavar: ocupan lugar las reservas del turno y también los autos que llegan sin reserva y se cargan en ese turno.
- Si el cliente no viene, el cupo se libera cuando pasa su turno.
- Si el turno está lleno, el bot ofrece el otro local (y si los dos están llenos, el próximo turno libre).
- Prioridad: que se vea funcional en la demo para venderla. Sin casos raros.
