# Qué son estas plantillas y qué no

[← Volver al proyecto](../../README.md) · [English](../en/03-limits.md)

- **Son un punto de partida, no un prompt de producción.** Los negocios, herramientas, horarios y cifras son inventados. Un prompt que va a atender clientes reales necesita tus herramientas, tus políticas y pruebas con llamadas reales.
- **Los patrones salen de la práctica**, pero cada texto está escrito desde cero para este repositorio, con negocios ficticios. No contienen textos, datos ni nombres de ningún cliente.
- **El validador revisa patrones**, no calidad. Una sección puede existir y estar mal escrita. El [proyecto 06](../../../06-voice-agent-prompt-guide) explica las 20 reglas y por qué existen; el [proyecto 09](../../../09-voice-agent-scenario-tests) revisa transcripciones de llamadas; aquí hay 20 de ejemplo ([llamadas de prueba](04-llamadas-de-prueba.md)), escritas a mano.
- **Las herramientas son de ejemplo.** Los nombres (`consultar_info`, `crear_ticket`…) no corresponden a ninguna plataforma en particular.
- **La plantilla de ventas y la de precalificación hacen llamadas de salida.** Antes de llamar a alguien necesitas su autorización y debes respetar las normas de tu país sobre llamadas comerciales y datos personales. El prompt solo cubre lo que dice el agente, no lo legal.
- **Cada plantilla supone una persona al teléfono que puede decir «no».** El agente respeta ese «no» y, si piden que no los llamen más, lo registra.
- **El tamaño importa.** Cada prompt ronda las 1.800 a 2.100 palabras; es largo a propósito, pero si tu plataforma tiene un límite, puedes recortar los ejemplos de objeciones y de variables antes que las reglas críticas.
