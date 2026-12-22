---
name: reporte-diario
description: Redacta el resumen del reporte diario de llamadas a partir del informe ya calculado (informe.json). Úsala cuando pidan el reporte, el resumen o el análisis de ayer. No calcules nada tú: solo redacta con las cifras del informe.
---

# Reporte diario de llamadas

Esta skill convierte un `informe.json` ya calculado en un resumen corto, siempre con el mismo formato. Los números los calcula el código, no tú: tu trabajo es redactar y señalar lo que merece atención.

## Cuándo usarla

- Piden «el reporte de ayer», «el resumen del día» o «cómo estuvimos ayer».
- Existe un `informe.json` del día que deja la tarea programada. Si no existe, genéralo (paso 1).

## Pasos

1. **Obtén el informe.** Si ya hay un `informe.json` de la fecha pedida, léelo y no consultes la base de nuevo. Si no, ejecuta:
   `node --disable-warning=ExperimentalWarning scripts/report.ts <base.db> <fecha|ayer> es --json > informe.json`
   (cambia la ruta de la base por la tuya). Si el comando termina con código 1, los datos no son confiables: ve al paso 2.
2. **Mira `dataStatus`.**
   - `unreliable`: no escribas cifras ni conclusiones. Responde solo: «No puedo resumir {fecha}: {mensajes de `issues`}», y di que hay que revisar la carga de datos.
   - `with-warnings`: escribe el resumen, pero empieza «Estado de los datos» con los avisos y di que las cifras pueden estar incompletas.
   - `ok`: sigue.
3. **Redacta con el formato fijo** (abajo). Mismos títulos y mismo orden todos los días, aunque el día sea aburrido.
4. **Verifica.** Guarda el resumen en `resumen.md` y ejecuta:
   `node --disable-warning=ExperimentalWarning scripts/verify.ts informe.json resumen.md`
   Si dice FALLA, corrige las cifras señaladas con las del informe y vuelve a verificar. No entregues un resumen que no pasó.

## Formato fijo

```
**Titular:** una frase con la cifra principal del día.

**Lo importante:**
- (máximo 3 puntos)

**Para vigilar:**
- (máximo 2 puntos)

**Estado de los datos:** ok | con advertencias | no confiable
```

## Reglas

- **Usa solo cifras que están en `informe.json`** y cópialas tal cual, con los mismos decimales. Si necesitas un número que el informe no trae, dilo («el informe no trae ese dato»); no lo calcules ni lo estimes.
- **No sumes, restas ni calcules porcentajes nuevos.** El informe ya trae las diferencias (`vsBaseline`).
- **No inventes causas.** Una hipótesis empieza con «Podría» y aclara que el informe no permite afirmarla. Nunca expliques un cambio con hechos que no están en el informe (promociones, cortes, campañas).
- **Habitual** significa el promedio del mismo día de la semana en las últimas 4 semanas (`baseline`); dilo así, no «el promedio» a secas.
- Escribe en español, sin adornos y sin mencionar esta skill.

## Ejemplo

Con `examples/informe-2026-12-18.json`, un resumen correcto es `examples/resumen-bueno.es.md`; `examples/resumen-cifra-inventada.es.md` es uno que el verificador rechaza.
