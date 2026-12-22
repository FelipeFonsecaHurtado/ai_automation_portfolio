# 1 · Cómo funciona

[← Volver al proyecto](../../README.md)

## El problema

Pedirle a una IA «sácame el reporte de ayer» todos los días es trabajo doble: cada mañana alguien pega datos, espera, revisa que las cifras estén bien y corrige el formato. Si la pregunta se repite, lo que hace falta no es un mejor prompt: es una automatización.

## La idea

Repartir el trabajo según quién lo hace mejor:

| Quién | Qué hace | Por qué |
|---|---|---|
| **El código** | Lee la base, valida que los datos estén completos y calcula todas las cifras | Hace siempre la misma cuenta y no inventa nada |
| **La IA** | Redacta un resumen corto a partir del informe ya calculado | Es buena escribiendo y señalando lo que llama la atención |
| **El verificador** | Comprueba que cada número del resumen exista en el informe | Atrapa la cifra inventada antes de que llegue a alguien |
| **La tarea programada** | Lo ejecuta cada mañana | Nadie tiene que acordarse de pedirlo |

## El flujo

```mermaid
flowchart LR
    T[Tarea programada<br/>cron, n8n u otra] --> R[report.ts<br/>base en solo lectura]
    R --> V{¿Datos<br/>confiables?}
    V -- no --> X[Código de salida 1<br/>y aviso: no hay reporte]
    V -- sí --> J[informe.json<br/>+ informe.md]
    J --> S[Skill: la IA redacta<br/>el resumen en formato fijo]
    S --> C[verify.ts<br/>¿cada cifra está en el informe?]
    C -- falla --> S
    C -- pasa --> E[Resumen entregado]
```

## Qué valida antes de calcular

Antes de dar una sola cifra, el reporte revisa la base y lo dice en la sección «Estado de los datos»:

| Aviso | Qué detecta | Gravedad |
|---|---|---|
| `stale` | La base no llega al día pedido (la carga no corrió) | Error: no hay reporte |
| `no-data` | Faltan las llamadas de ese día pero hay fechas posteriores, o todas sus filas son inválidas | Error: no hay reporte |
| `low-volume` | Menos de la mitad de las llamadas de un día comparable | Aviso: calcula, pero lo marca |
| `hour-gap` | Horas hábiles sin llamadas cuando lo habitual son al menos 5 por hora | Aviso |
| `invalid-rows` | Filas con cola vacía, resultado desconocido, duración negativa, transferida sin pasar por el agente… | Aviso: las excluye y dice cuántas |
| `no-baseline` | Menos de 2 días comparables en las últimas 4 semanas | Aviso: la comparación es poco fiable |

Si hay un error, el comando termina con **código 1** y no escribe ninguna cifra. Una tarea programada que falla en voz alta es mejor que un reporte bonito con datos a medias.

## Qué cifras calcula

Llamadas, abandono, espera media, duración media, llamadas que atendió solo el agente, transferencias del agente a una persona, ventas cerradas y sin resolver; todo comparado con **el promedio del mismo día de la semana en las últimas 4 semanas** (un viernes se compara con viernes, no con un domingo), por cola y con la hora pico. Todas con un decimal, redondeadas una sola vez; las diferencias se calculan con los números ya redondeados, así quien reste lo que ve obtiene lo mismo.

## Por qué el formato nunca cambia

El reporte tiene siempre las mismas cinco secciones, con datos buenos, con avisos o sin datos. La skill obliga a la IA a usar siempre el mismo formato de resumen. Dos ejecuciones distintas se parecen entre sí, y quien lo lee sabe dónde mirar.
