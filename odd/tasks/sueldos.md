# Sueldos en Caja

Pagar sueldos desde Caja, al lado de los gastos, y que se descuenten de la caja. Rama `tomas/sueldos`, encima de `tomas/cola-y-carga`.
Diseño aprobado: `design/sueldos/` (01-pagar-sueldo.html, 02-caja.html).

## Specs

S1 — «aparte de tener gastos tener un sueldo al lado». Botón «Pagar sueldo» en Caja, al lado de «Cargar gasto»; abre una hoja con Empleado, Qué le pagás (Día, Semana, Horas extra, Adelanto), Cuánto, Detalle (opcional, ej. «44 horas») y Pagado con (Efectivo, Transferencia).
- Empleado y monto obligatorios; el monto con las reglas de los gastos. La app no calcula el monto.
- El empleado es texto libre, sin alta; sugiere los nombres ya usados en ese local. Mayúsculas y espacios de más no crean otro empleado.
S2 — «también se descuenta eso de la caja». En efectivo baja el efectivo en caja y el esperado del conteo; por transferencia queda registrado y no lo toca.
S3 — «no mensual porque hay empleados que se manejan semanales O hasta del día». Al escribir un empleado con pagos en la semana (lunes a domingo) se ve «Ya cobró esta semana», el total y cada pago con su día.
S4 — Sueldos aparte de gastos: total propio y filtro propio en Movimientos, y renglón propio en la hoja impresa, Finanzas y el resumen de las 21. No se cuentan dos veces: la ganancia y el efectivo restan gastos + sueldos una sola vez.
S5 — Un sueldo se puede corregir y anular como un gasto. Todos los roles que ven Caja lo ven y lo cargan.
S6 — Compatibilidad: lo ya guardado se reaplica idéntico (los gastos «Personal» viejos siguen siendo gastos). Reglas de lo nuevo en `admitir`. Sin migraciones.

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1–S6 | worker | 3bacf9c |
| T2 | todas | verificador + navegador + revisión nativa + PR | commit de arreglos |

## Log

L1 — Ezequiel, reenviado por Tomás: «Parte de los sueldos, lo queremos agregar a lo quiso agregar a la caja porque hay veces que Marcos como tienen empleados muy muy variables Marco no paga directamente ahí o sea y si te tantas horas esta semana te pago el sueldo y tantas horas extra quiere esas cosas quiero ir a la caja porque también se descuenta eso de la caja no mensual porque hay empleados que se manejan semanales O hasta del día, por eso quería agregar aparte un gastos y aparte de tener gastos tener un sueldo al lado».
L2 — Tomás, sobre la pantalla propuesta (el monto lo pone Marcos, la app no calcula horas): «si esta bien».
L3 — Un sueldo se guarda como `Gasto` con la marca `sueldo`: un equipo con la versión anterior lo ve como gasto «Personal» y su caja da bien. `npm run verificar`: 125 archivos, 1833 tests. Revisión nativa de 3bacf9c: aprobada. Verificador: S1–S6 cumplen (28.000 comandos viejos sin diferencias; 22.499 pasos contra una cuenta aparte). Corregido: aviso si se anuló en otro equipo mientras se corregía, y orden por hora de los pagos de la semana.
