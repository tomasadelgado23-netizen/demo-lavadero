# QA final antes de instalar (26/12)

Arreglos de la revisión completa en Chrome real, sobre una copia de la base. Rama `tomas/qa-final`.

## Specs

S1 — Un auto listo y sin cobrar sigue en «Para retirar» y en «Falta cobrar» hasta que se cobra o se anula, también los días siguientes, y muestra la fecha en que quedó listo. Hoy `sinCobrar` (`lib/consultas/caja.ts`) solo toma los listos de hoy: al otro día desaparece de Inicio, Detailing y Caja y no hay cómo cobrarlo. Finanzas («Falta cobrar») da el mismo total que Caja en cualquier período: es lo que se debe ahora. El cobro cuenta en la caja del día en que se cobra (ya es así). El bloqueo de la patente en «Para retirar» sigue a la lista.
S2 — El encargado no ve la opción «Los dos locales» al cargar o corregir un gasto (el servidor la rechaza siempre: «Eso lo cambia solo el dueño.»). El dueño la sigue viendo. El encargado tampoco ve «Editar» ni «Anular» en un gasto conjunto.
S3 — Un doble toque en «A secado» pasa un solo auto (hoy, el segundo toque le cae al auto que sube). Vale para las tarjetas y para el «A secado» del aviso de arriba. Lo mismo después de «Listo y avisar» / «Listo sin avisar».
S4 — Un doble toque en «Listo» deja la pregunta abierta (hoy la abre y la cierra, porque «Todavía no» aparece en el mismo lugar). En Secado y en Detailing.
S5 — En el celular (320, 360 y 390 px) ninguna pantalla se corre de costado: Inicio con 4 o más próximas salidas (`FranjaSalidas`: los `sr-only` escapan de la lista; con `relative` se corrige), Clientes → Promos (las 4 opciones de «Tipo») y Cargar gasto (también con el local «Sucursal Alvear»).
S6 — «Próximas salidas» muestra solo los autos que siguen adentro, los mismos que abre «+N más». Los listos ya están en «Para retirar».
S7 — Una hora de retiro que ya pasó no se carga: «Esa hora ya pasó. Poné a qué hora lo retira.» en el campo de hora. Al cargar y al pasar de Detailing a lavado. Solo en el formulario, nunca en `admitir` ni en el reductor: con otro reloj o sin internet, el servidor rechazaría un auto ya cargado.
S8 — El WhatsApp de un cliente se corrige en su ficha (Clientes), con un comando nuevo `corregirTelefono { clienteId, telefono }`. Mal escrito: el mismo error que en la carga. Si ya es de otro cliente, no entra y dice de quién es. Lo puede usar el encargado, como el nombre.
S9 — El cierre no termina autos en cola que entraron después de la hora del cierre (`finesDelLocal` ya lo cuida para los que están adentro, no para `esperandoEn`).
S10 — En Ajustes, si un cambio no vale, no queda a la vista la confirmación del cambio anterior.
S11 — `docs/guia-encargado.md` y `docs/guia-encargado.html` coinciden con la app: secado obligatorio («Listo» solo desde Secado), hora de retiro obligatoria (salvo «Espera en el local»), la columna se llama «En cola», y se explican «⋯ Corregir», «Espera en el local», cómo corregir un WhatsApp y que lo no cobrado queda para el día siguiente.

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1–S11 | worker; Chrome y revisión: padre | este PR |

## Log

L1 — «esta todo bien en la app? manda un agente a revisar todo y que funcione y decime que quedo sin hacer. tomalo como QA»
L2 — Informe con los defectos y la pregunta «¿Arreglo todo esto en un PR? Los autos sin cobrar quedarían en «Para retirar» y en «Falta cobrar» hasta que se cobren, con la fecha en que quedaron listos.» Tomás: «Si».
L3 — Cierre (S9): si queda un lugar libre, el que entró a la cola después de las 21 pasa a Lavando a la hora en que corre el cierre; nunca se termina solo.
L4 — Probado en Chrome 159 con una copia de la base: S1–S4 y S6–S10 en compu; S5 en 320, 360 y 390 px, 69 pantallas (dueño y encargado, local «Sucursal Alvear») sin desborde. La cabecera del dueño empujaba «Salir» afuera en 320: el nombre del local ahora se corta con «…».
L5 — Revisión independiente (la nativa quedó frenada por `managed_assets_outdated`). Arreglado: un cierre atrasado no suma deuda posterior a ese día; con varios días para cerrar, solo el último hace lugar en la cola; «Facturado» es solo de hoy y «Falta cobrar» dice cuántos son de otros días. Queda anotado, sin cambiar: una carga sin conexión con el número viejo puede volver a pisar un WhatsApp corregido, y la pausa de 0,7 s vale para todas las tarjetas.
