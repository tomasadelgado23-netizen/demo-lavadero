# Cola manual, carga en un panel y precio editable

Pedidos del cliente en la implementación en el local (31/12/2026). Rama `tomas/cola-y-carga`.
Diseño aprobado: `design/cola-y-carga/` (01-cola.html, 02-cargar-auto.html). La computadora manda; el celular tiene que andar.

## Specs

S1 — Cola manual. «cuando carguemos los autos […] que en vez de aparecer en lavado, aparezca acá. Y que acá se vayan acomodando por la hora»; «Claro, que acá no tenga límite»; «que nosotros pongamos que el auto va lavado».
- Todo auto de lavado cargado con esta versión queda «En cola», haya o no lugar, ordenado por hora de retiro (la más temprana primero). Nunca pasa solo a Lavando: ni al liberarse un lugar, ni al cambiar los lugares, ni al anular, ni en el cierre de las 21.
- Botón «Lavar» en la tarjeta, en «Por hora» y en la hoja del auto: comando nuevo `pasarALavado`. Con Lavando lleno el botón está deshabilitado y dice «Sin lugar», como hoy «A secado» con el secado lleno.
- Un «Lavar» tocado por error se puede volver a la cola, con el mismo mecanismo que ya vuelve una etapa.
- Detailing no cambia. Un detailing que pasa a lavado cae en la cola.
- En el celular, la pestaña «En cola» se ve siempre y es la que queda elegida después de cargar.
- Los textos que hoy dicen que el auto entra solo dejan de decirlo.

S2 — Compatibilidad (obligatoria). El servidor guarda las acciones y rearma el estado reaplicándolas con la misma función; hay instantáneas y equipos con cola sin internet.
- Lo ya aceptado se reaplica idéntico. El comportamiento nuevo lo decide un dato opcional del comando (`cargarAuto`, `cambiarServicio`) que se guarda como marca en el `Lavado`; `hacerLugar` y el cierre siguen haciendo entrar solos únicamente a los autos sin marca. Las reglas de lo nuevo van en `admitir`, no en el reductor.
- Un comando de un equipo con la versión anterior (sin el dato) se acepta y sigue la regla vieja. Los autos que ya estaban en cola también se pueden pasar con «Lavar».
- Sin migraciones de base.

S3 — Carga en un solo panel. «Lo más importante es que esté centrado en un solo […] que no tengan que estar buscando cada cosa»; «la nota esté directa».
- La hoja de cargar se ensancha a unos 940 px en la computadora: a la izquierda datos, hora y nota; a la derecha servicio y adicionales en tres columnas. Adicionales y nota siempre a la vista; desaparece «Agregar adicional o nota». Las otras hojas no cambian de ancho.
- A 1366×650, con 6 servicios y 11 adicionales, entra sin bajar. En el celular, una columna.

S4 — Precio editable. «hacemos que el precio sea editable cuando viene el cliente también»; «cuando lo puedan cobrar, puedan modificar el precio»; «Lo que vos vas a poder editar es el precio completo».
- Al cargar: el total se calcula solo y se puede escribir a mano. Si difiere, al lado dice «De lista $49.000» y un botón «Volver al de lista», SIN subrayado (pedido de Tomás). Con promo, el calculado ya la incluye.
- Escrito a mano, elegir otro servicio o adicional no lo pisa.
- Al cobrar (hoja del auto y Caja → Falta cobrar): el mismo campo de total antes de elegir el medio. Lo cobrado es lo que suman Caja, Finanzas y el resumen.
- Vale pesos enteros mayores que cero, con el tope que ya usa el catálogo. Inválido: error en el campo y no se guarda nada; el servidor también lo rechaza.
- «Deshacer» un cobro vuelve al importe de antes de cobrar.
- Al corregir el servicio de un auto con precio a mano, el importe vuelve a calcularse de lista, con la promo que tenía (el precio a mano no se interpreta como un descuento).

S5 — Tarjeta. «El más importante es la patente, después tenemos el nombre abajo, y después el vehículo que es»; «acá falta el teléfono también»: controlan a quién le entregan el auto.
- La tarjeta y «Por hora» muestran patente, nombre, teléfono, modelo, trabajo y nota. Sin nombre no queda un renglón vacío.

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1, S2 | worker | 4863531 |
| T2 | S4, S2 | worker | 2d2379c |
| T3 | S3, S5 | worker | 8c41501 |
| T4 | todas | verificador independiente + navegador + revisión nativa | abd1daa |

## Log

L1 — Tomás: «fijate la transcripcion de la implementacion de ezequiel (esta en descargas), para ver que cambios tenemos que hacer y que ideas rondan».
L2 — Tomás: «Si que todos vean todo porq son de confianza. ahi te respondo los de los sueldpos». Accesos: se resuelve dando el rol Dueño en Ajustes → Usuarios, sin código. Sueldos: aparte, espera el Excel.
L3 — Sobre el diseño, Tomás: «Si dale [imagen: «Volver al de lista» subrayado] sacale ese subrayado esta bien».
L4 — Sueldos, Tomás reenviando a Ezequiel: «Parte de los sueldos, lo queremos agregar a lo quiso agregar a la caja porque hay veces que Marcos como tienen empleados muy muy variables Marco no paga directamente ahí o sea y si te tantas horas esta semana te pago el sueldo y tantas horas extra quiere esas cosas quiero ir a la caja porque también se descuenta eso de la caja no mensual porque hay empleados que se manejan semanales O hasta del día, por eso quería agregar aparte un gastos y aparte de tener gastos tener un sueldo al lado». Va en su propia rama, después de esta; primero la pantalla.
L5 — T1–T3: `npm run verificar` exit 0 (122 archivos, 1780 tests). Marca por comando: `colaManual`, `aCola`, `importe`. Assess: riesgo alto (ítem 3).
L6 — Revisión nativa por commit (4863531, 2d2379c, 8c41501): aprobada, solo observaciones. Verificador independiente: S1, S2 y S5 cumplen (150.000 comandos viejos, 0 diferencias); S3 y S4 con un defecto cada uno, corregidos con test: la hoja se corría en el celular y «De lista» perdía la promo al cobrar. También: teléfonos con característica de cuatro cifras y una frase de la guía.
L7 — Conocido, sin cambiar: dos equipos sin internet que ocupan el último lugar a la vez; al volver, el segundo «Lavar» se rechaza y también lo que siguió con ese auto (hay que cobrarlo de nuevo). Con «A secado» ya pasaba igual.
