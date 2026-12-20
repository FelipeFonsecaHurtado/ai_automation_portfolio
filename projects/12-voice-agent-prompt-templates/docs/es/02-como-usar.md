# Cómo usar una plantilla (y para qué sirve el ejemplo)

[← Volver al proyecto](../../README.md) · [English](../en/02-how-to-use.md)

Cada caso viene en **dos versiones**, generadas desde la misma fuente (así nunca se desalinean):

| Versión | Archivo | Para qué |
|---|---|---|
| **Plantilla para copiar y pegar** | `prompts/<caso>/es/plantilla.md` | Es la que copias. Trae las 13 secciones y las partes que debes cambiar marcadas con **✏️ CAMBIA AQUÍ**. |
| **Ejemplo ya lleno** | `prompts/<caso>/es/ejemplo.md` | Es cómo debe quedar la plantilla después de llenarla, con un negocio inventado. Úsala para ver el nivel de detalle esperado. |

Casos: `ventas`, `precalificacion`, `soporte`, `atencion`, `confirmacion-citas`. En inglés, `prompts/<case>/en/template.md` y `example.md`.

## Paso a paso

1. Abre la **plantilla** del caso que se parece al tuyo y, al lado, el **ejemplo**.
2. Busca cada marca. Hay dos clases:
   - **Línea completa** `> ✏️ CAMBIA AQUÍ — Herramientas: …`: reemplázala por el contenido de esa parte (herramientas, restricciones, preguntas de calificación…). La instrucción dice qué poner; el ejemplo muestra cómo se ve.
   - **En medio de una frase** `[CAMBIA AQUÍ: nombre del agente]`: reemplaza solo ese corchete.
3. **No toques lo que no está marcado.** Son las reglas indispensables (anuncio = acción, transferencia real, IDs exactos, cierre en silencio…). Si las cambias sin saber por qué, vuelven los fallos que están para evitar.
4. Borra el comentario del principio (`<!-- PLANTILLA … -->`).
5. Revisa tu prompt:

```bash
node scripts/check.ts mi-prompt.md        # o: npm run check:mine
node scripts/check.ts mi-prompt.md en     # si está en inglés
```

El validador dice qué secciones faltan, si dejaste alguna marca sin reemplazar, si usas una variable `{x}` que no declaraste en Contexto, y qué reglas del proyecto 06 no se cumplen. Termina con código 1 si hay algo grave.

6. **Llama al agente y escúchalo.** Un prompt que pasa el validador todavía puede sonar mal.

## Si tu plataforma tiene otros nombres

Las herramientas de la plantilla (`consultar_info`, `agendar_con_asesor`, `crear_ticket`…) son nombres de ejemplo. Cámbialos por los de tu plataforma **en todo el prompt**, no solo en la lista de herramientas, y mantén `get_current_time` si tu plataforma da la hora de otra forma: lo importante es que el agente nunca calcule la hora de memoria.

## Para modificar las plantillas del repositorio

Las plantillas se generan; no se editan a mano. La fuente está en `sources/` (un `.md` por caso e idioma, más los trozos compartidos en `sources/_shared/`) y se regenera con `npm run build`. `npm test` y la integración continua fallan si lo generado no coincide con su fuente.
