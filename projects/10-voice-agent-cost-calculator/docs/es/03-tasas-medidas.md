# Medir las tasas con llamadas reales

[← Volver al proyecto](../../README.md) · [English](../en/03-measured-rates.md)

Los números que más se adivinan en un escenario son cuatro: **minutos por llamada, citas que cierra el agente solo, transferencias y citas fantasma**. Con un CSV de llamadas no hace falta adivinarlos: la calculadora los mide.

```bash
node scripts/calc.ts mi-escenario.json es --llamadas mis-llamadas.csv
npm run calc:llamadas      # con los ejemplos del proyecto
```

El CSV es el mismo que usa el [proyecto 07](../../../07-voice-agent-call-metrics/README.md) (`examples/llamadas-demo.csv` es una copia ficticia). Columnas obligatorias: `call_id`, `duration_s`, `appointment_booked` (`yes`, `no`, `not_asked`), `booking_tool_status` (`ok`, `error`, `none`) y `transferred` (`yes`/`no`). Las demás columnas se ignoran.

## Cómo se mide cada tasa

| Tasa | Se cuenta cuando… |
|---|---|
| Minutos por llamada | Promedio de `duration_s` de todas las llamadas, entre 60 |
| Citas que cierra el agente solo | `appointment_booked = yes`, `booking_tool_status = ok` y **no** se transfirió |
| Llamadas transferidas | `transferred = yes` |
| Citas fantasma | `appointment_booked = yes` pero la herramienta **no** devolvió `ok` |

Todas se dividen entre el total de llamadas válidas. Una llamada transferida donde luego la persona agendó **no** cuenta como cita del agente: esa parte la modela `transferBookingRate`, que no se mide y sigue como está en el escenario. Por eso `bookingRate` + `transferRate` nunca pasa de 1.

## Qué cambia y qué no

Solo cambian las cuatro tasas del agente. **No cambian** el volumen mensual, los precios, el costo fijo, la inversión ni todo el bloque del equipo humano: el CSV no sabe nada de eso.

El informe muestra primero una tabla con lo que decía el escenario y lo medido, y después el cálculo con lo medido.

## Qué pasa con las filas malas

Una fila con `call_id` vacío o repetido, duración inválida o valores fuera de lo permitido se **ignora** y se cuenta en un aviso; el resto se usa. Si faltan columnas, el archivo está vacío o no queda ninguna llamada válida, el programa lista el motivo con su línea y termina con código 2.

## Qué no creerle

- **Con pocas llamadas las tasas se mueven mucho.** Por debajo de 30 llamadas el informe avisa; incluso con 150, una semana rara cambia el resultado. Mide con un mes completo.
- **«Cita fantasma» y «cierra sola» salen de lo que registró la evaluación y la herramienta.** Si tu evaluación posterior marca mal, las tasas también salen mal (el proyecto 07 avisa de esos casos).
- **El CSV mide el pasado.** Si cambias el prompt o el flujo de transferencias, vuelve a medir.
