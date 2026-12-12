# El modelo de costos, paso a paso

[← Volver al proyecto](../../README.md) · [English](../en/01-the-model.md)

La pregunta no es «¿cuánto cuesta el agente?», sino **«¿cuánto cuesta atender una llamada con agente frente a atenderla solo con personas, contando lo que el agente no resuelve?»**. Un agente barato por minuto puede salir caro si transfiere demasiado.

## Costo de un minuto de una persona

```
costo del minuto = costo por hora / 60 / ocupación
```

A una persona se le paga la hora completa, pero solo una parte está de verdad en llamada (el resto: espera, pausas, formación). Con 4,50 de costo por hora y 55 % de ocupación, un minuto productivo cuesta 0,136, no 0,075. Es el número que más se subestima.

## Solo personas

```
costo = llamadas × minutos por llamada × costo del minuto humano
```

## Con agente de voz

```
costo = plataforma y telefonía      llamadas × minutos del agente × (plataforma + telefonía por minuto)
      + personas en transferencias  llamadas × tasa de transferencia × minutos por transferencia × costo del minuto humano
      + citas fantasma              llamadas × tasa de citas fantasma × minutos de volver a contactar × costo del minuto humano
      + costo fijo mensual
```

- **Transferencias:** la llamada se paga dos veces: el tiempo del agente y el de la persona. Es la palanca más grande y por eso hay una tabla de sensibilidad.
- **Citas fantasma:** cuando el agente dice «agendé» y la herramienta no lo confirmó (ver el [proyecto 07](../../../07-voice-agent-call-metrics/README.md)), alguien tiene que volver a llamar. Es un costo real que casi nunca se cuenta.
- **Citas:** las que el agente cierra solo, más las que una persona cierra después de una transferencia.

## Lo que calcula

| Resultado | Cómo se obtiene |
|---|---|
| Ahorro al mes | costo solo personas − costo con agente |
| Costo por cita | costo del mes / citas del mes |
| Punto de equilibrio | costo fijo / (costo por llamada solo personas − costo variable por llamada con agente). «No existe» si cada llamada ya cuesta más con agente |
| Recuperación de la inversión | costo de montarlo / ahorro mensual |
| Tasa máxima de transferencias | la tasa a la que el ahorro llega a cero con tu volumen |
| Sensibilidad | el ahorro con tasas de transferencia de 10 % a 60 % |

## Cómo leerlo (y qué no creerle)

- **El resultado es tan bueno como los supuestos.** Los números de los ejemplos son **inventados**: cámbialos por los tuyos medidos (el [proyecto 07](../../../07-voice-agent-call-metrics/README.md) da la tasa de transferencias, las citas y las citas fantasma de llamadas reales).
- **El modelo es lineal:** supone que el costo por llamada no cambia con el volumen. No modela picos, turnos ni contratación por escalones.
- **No cuenta lo que no se mide:** satisfacción, citas que no se pierden por atender 24 horas, ni el costo de equivocarse. Un agente puede no ahorrar y aun así convenir por cobertura; el programa solo responde la parte del dinero.
- **No convierte monedas:** la moneda es solo una etiqueta.
- **Dos números a vigilar antes de decidir:** la tasa de transferencias y la ocupación humana. Si cualquiera está mal, la conclusión cambia.
