# Campos del escenario

[← Volver al proyecto](../../README.md) · [English](../en/02-scenario.md)

Un archivo JSON. Las tasas van entre 0 y 1 (`0.25` = 25 %). Los valores de [`examples/`](../../examples) son **ficticios**: cámbialos por los tuyos.

| Campo | Qué es |
|---|---|
| `name`, `currency` | Nombre y etiqueta de la moneda (`USD`, `COP`…) |
| `monthlyCalls` | Llamadas al mes (> 0) |
| `agent.avgCallMinutes` | Minutos promedio de una llamada con el agente (> 0) |
| `agent.platformPerMinute`, `agent.telephonyPerMinute` | Costo por minuto de la plataforma de voz y de la telefonía |
| `agent.bookingRate` | Citas que el agente cierra solo, **confirmadas por la herramienta** |
| `agent.transferRate` | Llamadas que pasan a una persona |
| `agent.humanMinutesPerTransfer` | Minutos que dedica una persona a cada transferencia |
| `agent.transferBookingRate` | De las transferidas, las que la persona termina agendando |
| `agent.ghostBookingRate` | Llamadas con «cita fantasma» |
| `agent.recontactMinutes` | Minutos de una persona para arreglar una cita fantasma |
| `agent.fixedMonthly`, `agent.setupCost` | Costo fijo mensual y costo único de montarlo |
| `human.hourlyCost` | Costo por hora de una persona, con prestaciones y herramientas |
| `human.occupancy` | Parte del tiempo pagado que está en llamada (> 0, ≤ 1) |
| `human.minutesPerCall` | Minutos por llamada atendida solo por personas |
| `human.bookingRate` | Citas que cierra una persona por llamada |

`bookingRate` + `transferRate` no puede pasar de 1: una llamada no puede cerrar la cita sola y además transferirse.

Si el escenario tiene errores, el programa los lista **todos de una vez** (campo y motivo) y termina con código 2.

## Cómo conseguir los números reales

- **Tasa de transferencias, citas y citas fantasma:** del [proyecto 07](../../../07-voice-agent-call-metrics/README.md) sobre tus llamadas. La calculadora puede medirlas sola con `--llamadas`: ver [medir las tasas con llamadas reales](03-tasas-medidas.md).
- **Minutos por llamada:** de la plataforma de voz (agente) y del registro de tu telefonía (personas).
- **Costo y ocupación humana:** de nómina y de los reportes de tu marcador. No uses 100 % de ocupación: casi nunca es real.
