# Qué medir en un agente de voz (y qué no creerle a un solo número)

[← Volver al proyecto](../../README.md) · [English](../en/01-what-to-measure.md)

Un agente de voz puede "agendar" muchas citas en el tablero y aun así dejar gente sin cita. La razón casi siempre es la misma: **el número sale de lo que el agente dijo, no de lo que la herramienta hizo**. Estas son las métricas del proyecto, con la pregunta que contesta cada una.

## Las métricas

| Métrica | Cómo se calcula | Qué te dice |
|---|---|---|
| **Citas según la evaluación** | `appointment_booked = yes` / llamadas | Lo que reporta el análisis posterior a la llamada. Es el número "de negocio", pero puede mentir. |
| **Citas confirmadas por la herramienta** | `yes` **y** `booking_tool_status = ok` / llamadas | El número en el que sí puedes confiar. |
| **Citas fantasma** | `yes` pero la herramienta no dijo `ok` | El agente confirmó una cita que no existe. Cada una es una persona que llegará y no tendrá cita. |
| **Citas sin marcar** | herramienta `ok` pero la evaluación no dijo `yes` | La evaluación se queda corta; tu porcentaje real es mayor. |
| **Transferencias y motivos** | `transferred = yes`, agrupadas por `transfer_reason` | Qué casos no resuelve el agente. Los motivos más repetidos suelen ser una herramienta que falta. |
| **Transferencias sin respuesta** | transferida y `transfer_connected = no` | La persona esperó y nadie contestó: falta horario de escalamiento o un plan B. |
| **Errores de herramienta** | llamadas con `tool_errors > 0` | Fallos propios o del proveedor. Sepáralos antes de culpar al prompt. |
| **Bucles** | `repeated_agent_turns >= 3` | El agente se repite sin avanzar. Falta una salida: transferir o cerrar. |
| **Llamadas cortas** | duración menor a 15 s | Colgaron antes de hablar: saludo largo o silencio inicial. |

## Los avisos y por qué esos límites

El informe termina con una lista de "qué mirar primero". Los límites están en `DEFAULT_THRESHOLDS` y se cambian en una línea:

- **Alta:** cualquier cita fantasma y cualquier transferencia sin respuesta. Son personas afectadas hoy; con una sola ya vale la pena actuar.
- **Media:** errores de herramienta por encima de 5 %, bucles por encima de 3 %, transferencias por encima de 35 %. Son tendencias: indican dónde mejorar.
- **Baja:** citas sin marcar y llamadas cortas por encima de 20 %.

Los límites son un punto de partida razonable, no una verdad: ajústalos a tu operación. El programa termina con código 1 si hay un aviso alto, para poder usarlo en un cron o en CI.

## De dónde salen los datos

Estos campos suelen existir en la evaluación posterior a la llamada y en el registro de ejecuciones de la plataforma. Lo importante es **atar `appointment_booked` al resultado de la herramienta** al diseñar la evaluación (regla «verdad atada a la herramienta», ver [el proyecto 06](../../../06-voice-agent-prompt-guide/README.md)); si no, las citas fantasma no se pueden detectar.

## Qué no hace

- No lee una plataforma por API: trabaja con un CSV que tú exportas. Así no necesita credenciales y no hay datos de clientes en el repo.
- No juzga la calidad de la conversación; mide resultados. Para eso están las llamadas de prueba y la revisión de transcripciones.
- Con pocas llamadas (menos de unas 50) los porcentajes bailan mucho; mira los conteos.
