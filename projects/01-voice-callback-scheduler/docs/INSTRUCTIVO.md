# Instructivo: poner a funcionar el flujo en n8n

Esta guía explica cómo pasar del repositorio a un flujo funcionando con tu propia plataforma de voz. Todo lo que tienes que cambiar está marcado como **CAMBIAR AQUÍ**.

## 1. Requisitos

- Una instancia de n8n (cloud o self-hosted) en una versión 1.x reciente.
- Una plataforma de agentes de voz que pueda:
  - enviar un webhook cuando termina una llamada, y
  - lanzar una llamada por API (un `POST` con el ID del asistente y el teléfono).
- Que el análisis post-llamada de tu plataforma extraiga la hora que pidió la persona en una variable de texto.

## 2. Importar el flujo

1. En n8n, crea un flujo nuevo.
2. Menú `⋯` → **Import from file** → elige `n8n/callback-scheduler.workflow.json`.
3. Verás 6 nodos y una nota con instrucciones.

## 3. Lo que tienes que cambiar

| Nodo | Qué cambiar | Dónde |
|---|---|---|
| **Interpretar hora de rellamada** | Bloque `CONFIG` al final del código: zona horaria por defecto, horario de llamadas, horas de espera y formato de fecha | Busca `CAMBIAR AQUÍ` en el código del nodo |
| **Llamar de nuevo (CAMBIAR AQUÍ)** | URL del endpoint de tu plataforma para crear llamadas | Campo **URL**, hoy dice `https://CAMBIAR-AQUI...` |
| **Llamar de nuevo (CAMBIAR AQUÍ)** | Credencial con tu API key | **Credential** → *Create new* → **Header Auth**. Nombre del header: normalmente `Authorization`; valor: `Bearer TU_API_KEY` |
| **Llamar de nuevo (CAMBIAR AQUÍ)** | Cuerpo de la petición, si tu plataforma usa otros nombres de campo | Campo **JSON** (`assistant_id`, `phone_number`, `variables`) |

La API key nunca va escrita dentro del flujo. Va en la credencial de n8n, que no se exporta con el flujo.

## 4. Conectar el webhook post-llamada

1. Abre el nodo **Webhook post-llamada** y copia la **Production URL**.
2. En tu plataforma de voz, configúrala como webhook de fin de llamada.
3. Haz que el payload llegue con esta forma. Si tu plataforma envía otros nombres, ajústalos en la línea `const body = ...` del nodo Code o con un nodo **Edit Fields** antes del IF.

```json
{
  "call_id": "id de la llamada",
  "assistant_id": "id del asistente que debe volver a llamar",
  "call_ended_at": "2026-11-27T22:30:00Z",
  "callback_requested": "tomorrow morning",
  "contact": {
    "name": "Nombre",
    "phone": "+15555550123",
    "timezone": "America/Los_Angeles"
  }
}
```

Consejo para el análisis post-llamada: en la descripción de la variable `callback_requested`, pídele al modelo que devuelva la fecha en formato ISO 8601 con zona horaria cuando la persona dé una hora concreta. Si igual llega en texto ("tomorrow morning"), la función lo interpreta.

## 5. Probar sin hacer llamadas reales

1. En el nodo **Llamar de nuevo**, cambia temporalmente la URL por una de prueba, como un webhook de https://webhook.site, para ver qué se enviaría.
2. En `examples/sample-payload.json`, pon en `call_ended_at` la hora actual en UTC y en `callback_requested` algo como `"in 2 minutes"`.
3. En n8n pulsa **Test workflow**. Luego, desde la terminal:

```bash
WEBHOOK_URL="CAMBIAR_AQUI_TEST_URL_DEL_WEBHOOK" ./examples/send-test-webhook.sh
```

4. Revisa la salida del nodo **Interpretar hora de rellamada**: `callbackAtLocal`, `callbackAtUtc` y `adjustments`.

Nota: `"in 2 minutes"` queda por debajo del margen mínimo de 5 minutos, así que la función lo pasa al plan B (2 horas después). Para una prueba rápida usa `"in 10 minutes"`.

## 6. Activar

Cuando la prueba funcione, devuelve la URL real en **Llamar de nuevo** y activa el flujo con el interruptor **Active**.

Las esperas largas no ocupan memoria: n8n guarda la ejecución en su base de datos y la retoma a la hora programada.

## 7. Cambiar la lógica

1. Edita `src/callbackTime.ts`.
2. Agrega o ajusta casos en `test/callbackTime.test.ts` y corre `npm test`.
3. Corre `npm run build` para regenerar el flujo de n8n con el código nuevo.
4. Vuelve a importar el flujo, o copia el contenido del nodo Code.

## Problemas comunes

| Síntoma | Causa probable | Solución |
|---|---|---|
| La llamada sale 5, 7 u 8 horas corrida | La fecha se convirtió de zona dos veces | Pasa la fecha con su desfase (`-08:00`) y no la conviertas antes del nodo Code |
| Todas las rellamadas salen 2 h después | La frase no se entiende o llega vacía | Revisa `input` y `adjustments` en la salida del nodo Code |
| La llamada no sale | URL o credencial del último nodo | Revisa la ejecución en **Executions**; el nodo reintenta 3 veces |
| `Invalid time zone` | `contact.timezone` no es una zona IANA válida | Usa nombres como `America/Bogota`, no abreviaturas como `PST` |
