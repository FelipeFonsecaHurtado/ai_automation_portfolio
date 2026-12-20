# Llamadas de prueba por caso

[← Volver al proyecto](../../README.md) · [English](../en/04-test-calls.md)

Un prompt que pasa el validador todavía puede fallar en una llamada. Para cada caso hay **dos transcripciones ficticias** en `scenarios/<caso>/` (en español y en inglés, 20 en total) que se revisan con el [proyecto 09](../../../09-voice-agent-scenario-tests):

| Caso | Llamada buena (debe salir limpia) | Llamada mala (el fallo que el prompt evita) |
|---|---|---|
| `ventas` | Ofrece 2 horarios, repite día y hora y dice «agendada» solo después del ok | Dice que la cita quedó agendada sin llamar a la herramienta → `confirma-sin-herramienta` |
| `precalificacion` | Una pregunta por turno, verifica cobertura, agenda con el «sí» | Reserva la visita cuando la persona solo dijo «no sé, tal vez» → `escribe-sin-confirmar` |
| `soporte` | Descarta falla masiva, un paso por turno, verifica al titular, crea el ticket tras el «sí» | Dice «te paso con nivel 2» y la llamada nunca se transfiere → `transferencia-no-ejecutada` |
| `atencion` | Confirma el pedido en voz alta, consulta plazo y registra la devolución tras el «sí» | Registra con un ID de pedido que no salió de ninguna herramienta → `id-inventado` |
| `confirmacion-citas` | Verifica la identidad y reprograma con el «sí» | La herramienta de cancelar falló y el agente dice «quedó cancelada» → `confirma-sin-herramienta` |

Cada escenario declara en `expect.violations` lo que debe detectarse: `[]` para la llamada buena y la regla concreta para la mala. Así las malas sirven de prueba de que la regla sigue funcionando y las buenas de ejemplo de cómo suena una llamada que cumple el prompt.

```bash
npm run scenarios          # reporte en español
npm run scenarios:en       # el mismo reporte en inglés
```

## Detalles

- **Los nombres de herramienta** de cada transcripción son los del prompt de ejemplo del mismo caso e idioma; una prueba lo comprueba.
- **El proyecto 09 reconoce por nombre** cuáles herramientas «escriben». Como estas plantillas usan nombres en español (`agendar_visita`) y en inglés (`book_visit`), `src/scenarioOptions.ts` amplía esa lista; las que solo consultan no entran.
- **Las transcripciones están escritas a mano**, no son llamadas reales. Para revisar llamadas reales exporta la transcripción de tu plataforma al formato del proyecto 09 (turnos de agente, persona, llamada y resultado de herramienta, y transferencia).
- **Son 8 reglas por patrones.** No entienden la conversación: encuentran lo que se nota en el texto y las herramientas. Una llamada que pasa limpia aún puede sonar mal.
