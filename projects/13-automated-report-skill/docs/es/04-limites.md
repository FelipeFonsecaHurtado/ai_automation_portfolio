# 4 · Límites y cuidado

[← Volver al proyecto](../../README.md)

Lo que este prototipo **no** hace, dicho claro.

## Sobre los datos

- **Los datos son inventados.** Una tienda en línea ficticia, 30 días generados con una semilla fija. No hay nada de ningún cliente ni de ninguna operación real.
- **No es un producto en producción.** Es un prototipo para enseñar el patrón: base → validar → calcular → redactar → verificar.
- **Los chequeos son heurísticas.** «Menos de la mitad de lo habitual», «al menos 5 llamadas por hora» y «últimas 4 semanas» son umbrales razonables, no verdades. Con otro negocio habrá que ajustarlos (están como constantes al principio de `src/report.ts`). Pueden dar falsas alarmas y pueden dejar pasar una carga mala que se parezca a un día normal.
- **«No tienes que revisar los datos» tiene letra chica:** el reporte revisa lo que sabe revisar. Un error que parezca un dato normal (por ejemplo, todas las llamadas desplazadas una hora) no lo detecta.

## Sobre el verificador

- **Solo mira números.** Una causa inventada sin cifras («las ventas cayeron por la promoción») pasa. La skill la prohíbe, pero el verificador no puede comprobarlo.
- **Un número inventado que coincide con otro del informe también pasa.** Si el texto dice «21 reclamos» y el informe trae 21 ventas, no lo nota.
- **No entiende si la conclusión es buena.** Comprueba cifras, no criterio. Alguien debe seguir leyendo el resumen.
- **Miles con separador** («1.234» o «1,234») se leen como decimales: con volúmenes de más de 999 llamadas diarias, escribe los números sin separador de miles.
- **A propósito es estricto:** si la IA suma dos cifras del informe y escribe el total correcto, se marca igual. Si hace falta ese total, que lo calcule el código.

## Sobre los tokens

`npm run tokens` compara el texto de las llamadas en bruto con el del informe y en la base de ejemplo da unas 56 veces menos. Es una **estimación gruesa** (caracteres entre 4), no el conteo de ningún modelo, y depende de cuántas filas tenga tu base y de cómo se las darías a la IA. Úsala como orden de magnitud, no como cifra para presumir.

## Sobre la herramienta

- **SQLite en Node es experimental.** El módulo `node:sqlite` de Node 22 imprime un aviso de «experimental», que los comandos silencian con `--disable-warning=ExperimentalWarning`. Puede cambiar en versiones futuras.
- **Fechas en hora local sin zona horaria.** El reporte supone que la base guarda la hora local y que «ayer» es el día anterior en el equipo que lo ejecuta.
- **No manda nada a nadie.** Genera el informe y verifica el resumen; enviarlo por correo o chat es otro paso que se agrega a la tarea programada.
