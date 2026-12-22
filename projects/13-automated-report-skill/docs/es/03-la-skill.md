# 3 · La skill

[← Volver al proyecto](../../README.md)

Una skill es una carpeta con un archivo `SKILL.md`: un encabezado con nombre y descripción, y debajo las instrucciones que la IA sigue cuando le piden esa tarea. Aquí hay una en español ([`skill/reporte-diario`](../../skill/reporte-diario/SKILL.md)) y otra en inglés ([`skill/daily-report`](../../skill/daily-report/SKILL.md)).

## Qué le pide a la IA

1. **Leer el informe ya calculado**, sin volver a consultar la base.
2. **Mirar el estado de los datos primero.** Si no son confiables, responder solo «no puedo resumir» con los motivos, sin cifras ni conclusiones. Si hay avisos, ponerlos al principio.
3. **Redactar en un formato fijo:** titular, hasta 3 puntos importantes, hasta 2 cosas para vigilar y el estado de los datos.
4. **Verificar** con `scripts/verify.ts` y corregir hasta que pase.

## Las reglas que más importan

- Solo cifras que están en el informe, copiadas tal cual. Nada de sumar, restar ni sacar porcentajes nuevos: eso ya lo calculó el código.
- Nada de causas inventadas. Una hipótesis empieza con «Podría» y aclara que el informe no permite afirmarla.
- «Habitual» siempre significa el promedio de ese día de la semana en las últimas 4 semanas.

## Por qué hace falta el verificador

Una instrucción en un prompt no es una garantía. La IA puede ignorarla un día entre cien. `scripts/verify.ts` toma el resumen, saca todos los números (menos fechas, horas y números de lista) y comprueba que cada uno esté en el informe, con el redondeo con el que lo escribió el texto. Si no está, el comando termina con código 1 y dice la línea.

```
FALLA: 2 de 15 cifras de examples/resumen-cifra-inventada.es.md no están en el reporte:
  línea 4: «31,5»  →  - El abandono subió 2,4 pp sobre lo habitual y la espera media fue de 31,5 s frente a 9,4 s.
  línea 5: «12»  →  - Las ventas cerradas fueron 21; lo habitual son 26,8, un 12 % menos.
```

## Cómo usarla

- **En Claude (o en otra herramienta que acepte skills):** copia la carpeta `skill/reporte-diario` a donde tu herramienta busque skills y ajusta las rutas de los comandos del `SKILL.md` a donde tengas el proyecto.
- **Sin skills:** el contenido del `SKILL.md` sirve igual como instrucciones del sistema o como prompt de un paso en una automatización.

## Cómo adaptarla

Cambia el formato fijo y los límites de puntos en el `SKILL.md`; el verificador no depende del formato, solo de los números. Si agregas cifras nuevas al informe (en `src/metrics.ts`), la skill puede usarlas sin tocar el verificador: todo número que esté en el JSON queda permitido.
