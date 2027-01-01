# 2 · Importarlo, adaptarlo y encenderlo

[← Volver al proyecto](../../README.md) · [English](../en/02-adapt-and-run.md)

## Para ejecutarlo en n8n

1. **Importa** `workflow/soporte-ia-demo.json` (menú del flujo → *Import from file*). Viene apagado.
2. **Crea las dos tablas de datos** con los datos de ejemplo de la carpeta `data/`:
   - «Soporte - correos por cliente»: columnas `correo` (texto), `cliente` (texto), `confirmado` (sí/no) y `persona` (texto). Datos en `correos-por-cliente.csv`.
   - «Soporte - fichas de clientes»: columnas `cliente` (texto) y `ficha` (texto), una fila por cliente. Datos en `fichas-de-clientes.csv`.

   Si tu versión de n8n permite importar CSV a una tabla, úsalo; si no, crea las columnas y pega las filas.
3. **Elige cada tabla** en los nodos «Leer correos autorizados» y «Leer fichas» (traen los marcadores `ID_TABLA_CORREOS` e `ID_TABLA_FICHAS`).
4. **Elige una credencial de Anthropic** en el nodo «Claude» y revisa el modelo que trae: cámbialo por uno que tengas disponible.
5. **Ejecuta «Probar sin Bitrix».** Corre los ocho casos de prueba en modo borrador: no lee ni escribe en ningún CRM.

## La ficha de cada cliente

La ficha es lo que le permite a la IA decidir qué es normal, qué datos pedir y qué es urgente. Tiene cinco secciones, una por línea, y el mensaje de sistema de la IA las nombra (`NORMAL`, `URGENTE`…), así que **no cambies los títulos**:

```text
SERVICIO: qué servicio tiene el cliente.
NORMAL: lo que parece una falla pero es el comportamiento esperado.
DATOS NECESARIOS: lo que hay que pedirle al cliente para investigar.
FALLAS CONOCIDAS: pistas para el equipo, no la causa del caso.
URGENTE: cuándo un caso no puede esperar.
```

## Qué cambiar para tu caso

| Qué | Dónde |
|---|---|
| Dirección de tu Bitrix24 y clave de la regla | Nodo «Configuración»: `bitrix_url`, `token_aviso` |
| Minutos de espera de los casos no urgentes | «Configuración»: `minutos_espera` (y el nombre del nodo «Esperar 10 minutos») |
| Remitente del correo | «Configuración»: `remitente` |
| Etapas y pipeline de tu CRM | `C1:NEW`, `C1:SOLUCIONADO`, `C1:INFO_REQUERIDA` en «Armar borrador» y «Registrar resultado»; `CATEGORY_ID: 1` en «Consultar el pipeline» |
| Personas a las que se avisa | `[USER=1]` y `[USER=2]` en «Armar borrador»; `RESPONSIBLE_ID` en «Enviar correo al cliente» |
| Quién eres y cómo escribes | El mensaje de sistema del nodo «Redactar con IA» (trato, país, qué no decir) |
| Clientes, correos y fichas | Las dos tablas y el nodo «Casos de prueba» |

Los textos y el código del flujo están en español de Colombia. Si lo usas en otro idioma, traduce también los mensajes del código, no solo el mensaje de sistema.

## Después de cambiar algo: `npm run check`

Cambiar el nombre de un nodo, un correo o el asunto sin tocar el resto rompe el flujo de formas silenciosas. `npm run check` revisa que todo siga alineado:

- cada nodo tiene un nombre único y cada conexión y cada `$('Nodo')` apuntan a un nodo que existe;
- el asunto del correo es el mismo en «Caso» (que lo busca para no responder dos veces) y en «Armar borrador» (que lo escribe);
- las claves de configuración que se leen existen, y los campos que lee el código están en el formato de salida de la IA;
- el demo viene en modo borrador, sin claves ni credenciales, y con correos `.example` y teléfonos ficticios;
- cada cliente tiene su ficha con las cinco secciones.

Las reglas están probadas: `npm test` rompe el flujo a propósito de 19 maneras (renombrar un nodo, cambiar el asunto en un solo lado, dejar una clave real…) y comprueba que cada una se detecta.

## De borrador a enviar, sin sustos

1. **Semanas en borrador.** Deja `modo = borrador` y lee los comentarios que deja la IA en los casos reales. Mide cuántos habrías enviado tal cual.
2. **Un solo destinatario.** Pon en `solo_enviar_a` un correo de prueba y cambia `modo` a `enviar`: solo los casos de ese correo se envían; el resto sigue en borrador.
3. **Vigila el primer envío** en Bitrix24: que el correo salga desde el remitente correcto, que el caso cambie de etapa y que el comentario diga «Enviada al cliente por correo».
4. **Abre el resto** vaciando `solo_enviar_a`.

## Para pedirle a otra IA que lo adapte

Este texto se puede copiar junto con el archivo JSON:

```text
Adapta este flujo de n8n para mi portafolio. Usa el archivo soporte-ia-demo.json y la documentación.
- Puedes inventar nombres de empresas, personas, correos y casos. Márcalos como datos de ejemplo.
- No inventes resultados, métricas, clientes ni testimonios. El proyecto todavía no los tiene.
- Usa correos terminados en .example y teléfonos ficticios.
- Si cambias un correo o el nombre de un cliente, cámbialo también en las dos tablas y en el nodo «Casos de prueba».
- Si cambias el nombre de un nodo, cámbialo también en connections y en el código que lo llama con $('Nombre del nodo').
- El texto «Soporte Demo - Caso #» está en los nodos «Caso» y «Armar borrador»: debe ser igual en los dos.
- Deja modo = borrador. No agregues claves reales.
- Al terminar, corre npm run check y npm test.
```
