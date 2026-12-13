# El modelo, paso a paso

[← Volver al proyecto](../../README.md) · [English](../en/01-the-model.md)

La pregunta es: **¿cuántas personas tengo que tener en línea, franja por franja, para que casi todas las llamadas se contesten rápido sin que el equipo esté quemado?** Contestarla con el promedio del día falla: a las 10:00 llegan el triple de llamadas que a las 19:00.

## 1. Carga de trabajo (erlangs)

```
erlangs = llamadas de la franja × TMO / duración de la franja (en segundos)
```

Un erlang es «una persona ocupada todo el rato». Con 36 llamadas en 30 minutos y 300 s de TMO, la carga es 36 × 300 / 1800 = 6 erlangs: seis personas trabajando sin parar. Con exactamente seis personas la cola crece sin control, por eso siempre hacen falta más que los erlangs.

El **TMO** (tiempo medio de operación) suma tres partes: conversación, espera con el cliente en línea y trabajo posterior a la llamada. La última se olvida mucho y pesa: la persona está ocupada aunque ya no hable.

## 2. Probabilidad de espera (fórmula C de Erlang)

Con `n` personas y `a` erlangs, la probabilidad de que una llamada tenga que esperar es:

```
B = Erlang B(a, n)               por recurrencia: B0 = 1,  Bk = a·Bk-1 / (k + a·Bk-1)
P(espera) = B / (1 − (a/n)(1 − B))
```

La recurrencia da el mismo resultado que la fórmula con factoriales, pero no se desborda con cargas grandes (con 500 erlangs, 500! no cabe en un número). Una prueba lo comprueba.

## 3. Nivel de servicio y espera media

```
nivel de servicio = 1 − P(espera) × e^( −(n − a) × objetivo / TMO )
espera media      = P(espera) × TMO / (n − a)
```

«80 % en 20 segundos» significa que ese porcentaje de las llamadas se contesta en 20 s o menos. La espera media es de **todas** las llamadas, incluidas las que no esperan nada.

## 4. Cuántas personas en línea

Se busca la menor cantidad de personas `n` que cumpla **las dos** cosas:

- el nivel de servicio llega al objetivo, y
- la ocupación (`a / n`) no pasa del tope. Sin tope, el nivel de servicio podría cumplirse dejando a las personas ocupadas casi todo el tiempo, y cualquier pico las desborda.

Si no hay llamadas en la franja, se necesitan 0 personas.

## 5. Cuántas personas programar (shrinkage)

```
a programar = en línea / (1 − shrinkage)   redondeado hacia arriba
```

El shrinkage es la parte del tiempo pagado en que la persona no está disponible: pausas, formación, reuniones, ausentismo. Con 30 % de shrinkage, por cada 7 personas en línea hay que programar 10.

## 6. Con un agente de voz que contesta primero

Si el escenario trae `voiceAgent`, se calcula además un segundo plan:

```
a personas llegan = llamadas × (1 − share)  +  llamadas × share × transferRate
TMO mezclado      = ponderado entre el TMO normal y el TMO de las transferidas
```

Las llamadas que el agente resuelve solo ya no llegan a una persona; las que transfiere llegan con otro TMO (la persona retoma el caso). El informe muestra cuánta gente menos se programa. **No incluye lo que cuesta el agente de voz**: para eso está el [proyecto 10](../../../10-voice-agent-cost-calculator/README.md).

## Qué no creerle

- **Erlang C supone que nadie cuelga mientras espera.** En la vida real la gente cuelga, y eso hace que el modelo pida algo más de gente de la necesaria. Es el sesgo conocido de Erlang C; un modelo con abandono (Erlang A) lo corrige y no está en este proyecto.
- **No arma turnos.** Entrega personas por franja, no quién entra a qué hora ni cuándo come. Las «horas de persona» son la suma de lo programado por franja.
- **Supone un solo grupo de personas** que atiende cualquier llamada. Con varias colas o habilidades (ventas, soporte, idiomas) hace falta un modelo multihabilidad.
- **Los resultados dependen de que el volumen y el TMO sean buenos.** Un TMO subestimado en 10 % se nota enseguida en el servicio.
