# Lista de verificación para revisar un flujo

Marca cada punto al revisar un flujo. Los que marca el auditor automático llevan su regla entre paréntesis.

## Entrada y salida
- [ ] Si quien llama espera el resultado, el webhook responde en la misma llamada y cada rama (éxito y fallo) tiene su respuesta (`webhook-sin-respuesta`).
- [ ] La respuesta incluye un código claro de éxito o error, no solo texto.
- [ ] El tiempo total del flujo, incluidos los reintentos, cabe en el tiempo máximo de quien llama.

## Llamadas a otros sistemas
- [ ] El método HTTP es el correcto: POST para enviar datos; los GET no llevan cuerpo (`get-con-cuerpo`).
- [ ] Los datos se mandan donde el otro lado los lee (cuerpo, parámetros o cabeceras).
- [ ] Hay reintento solo para errores 5xx, y solo si repetir no duplica nada (`sin-reintento`).
- [ ] Ningún nodo está en "continuar ante fallo" sin motivo documentado (`continuar-ante-fallo`).
- [ ] Las claves están en el gestor de credenciales, no escritas en el flujo (`credencial-en-el-flujo`).

## Datos
- [ ] Una lista vacía no se trata como "existe". Se revisa el primer elemento, no la lista.
- [ ] Los campos opcionales vacíos (por ejemplo, una fecha) no rompen el paso siguiente: hay una condición o un valor alterno.
- [ ] Las fechas viajan en ISO 8601 con zona horaria y se comparan como instantes.
- [ ] Las conversiones de zona horaria se hacen una sola vez, y el agente recibe la hora local ya calculada.
- [ ] Teléfonos y correos se normalizan antes de buscarlos o compararlos.

## Operación
- [ ] Hay un flujo de errores que avisa a una persona (`sin-flujo-de-errores`).
- [ ] Las conexiones (correo, calendario) tienen una fecha de revisión; las que expiran se reconectan antes de vencer.
- [ ] El flujo escribe su propio registro para poder reconstruir lo que pasó.
- [ ] Hay un registro de cambios con fecha, motivo y referencia.
- [ ] Se verificó la versión **publicada**, no solo el borrador.
