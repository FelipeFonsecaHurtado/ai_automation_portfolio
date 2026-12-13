# Por qué esta calculadora y cómo contrastarla con otras

[← Volver al proyecto](../../README.md) · [English](../en/03-why-and-how-to-compare.md)

En internet hay muchas calculadoras de Erlang C, algunas muy buenas. Esta no pretende reemplazarlas. Está por cuatro razones, y **te invitamos a contrastarla** con las otras.

## Por qué está

1. **Es abierta y auditable.** Cada paso está en [el modelo](01-el-modelo.md) y en un archivo corto de código. Muchas calculadoras en línea no muestran su fórmula: das números y recibes un resultado que no puedes revisar.
2. **Dice sus límites.** Erlang C supone que nadie cuelga mientras espera y tiende a pedir más gente de la necesaria. Aquí está escrito, en el informe y en la documentación.
3. **Incluye lo que casi nadie olvida pero muchas omiten:** shrinkage, tope de ocupación y TMO separado en tres partes.
4. **Compara con un agente de voz.** Muestra cuánta gente menos se programa si un agente contesta primero y transfiere una parte, con otro TMO en lo transferido.

## Cómo se comprobó

Los resultados se comparan, en las pruebas, con una implementación **independiente** en Python que usa la fórmula directa con potencias y factoriales (la de este proyecto usa una recurrencia estable). Coinciden hasta el sexto decimal en cinco casos. Además hay pruebas de coherencia: con una persona menos no se cumple el objetivo, más personas nunca empeoran el servicio y las cargas grandes no se desbordan.

## Cómo contrastarla

Usa los mismos datos en otra calculadora de Erlang C y compara. Este caso es fácil de reproducir:

| Dato | Valor |
|---|---|
| Llamadas en una franja de 30 minutos | 75 |
| TMO | 240 segundos (conversación + espera + trabajo posterior) |
| Personas en línea | 12 |
| Umbral de nivel de servicio | 20 segundos |

Resultado esperado: carga de **10 erlangs**, probabilidad de espera de **44,9 %** y nivel de servicio de **61,96 %** (con 11 personas, 68,2 % de probabilidad de espera). Si otra calculadora da algo parecido, la fórmula coincide.

## Por qué pueden salir resultados distintos

- **El TMO:** algunas calculadoras piden solo conversación y no cuentan el trabajo posterior. Un TMO menor da menos gente.
- **Shrinkage:** unas lo suman y otras entregan solo las personas en línea. Compara «en línea» con «en línea», y «programar» con «programar».
- **Tope de ocupación:** aquí se aplica, y puede pedir más personas que el solo nivel de servicio. Algunas calculadoras no lo tienen.
- **Redondeo y tamaño de franja:** una calculadora por horas y otra por 30 minutos dan cosas distintas si el volumen cambia dentro de la hora.
- **Abandono:** las que usan Erlang A (con gente que cuelga) piden menos personas que Erlang C.

Si encuentras una diferencia que no se explica con esto, es una buena razón para abrir un *issue*.

## Qué no es

No es una herramienta de gestión de personal. No arma turnos, no programa pausas, no maneja varias colas ni pronostica llamadas. Calcula **cuánta gente hace falta por franja** y lo explica.
