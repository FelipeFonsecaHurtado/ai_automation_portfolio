# Guía de auditoría de flujos de automatización

Úsala cuando tengas varios flujos en producción y empiecen a aparecer fallos sin causa clara, o como revisión periódica (por ejemplo, una vez al mes).

## Principios

1. **El éxito del agente no prueba nada.** Un agente de voz puede decir "quedó confirmada" mientras la herramienta falló. La fuente confiable es el sistema de destino (el calendario, el CRM), no el mensaje.
2. **Prioriza por la persona afectada, no por el número de errores.** Un error que se repite 70 veces y no afecta a nadie vale menos que uno que deja a una persona sin cita.
3. **Un cambio a la vez, y verifica la versión publicada.** Si cambias cinco cosas juntas no sabrás cuál arregló o rompió algo.
4. **No escondas errores.** "Continuar ante fallo" convierte un problema visible en uno silencioso.

## Paso 1. Inventario

Lista todos los flujos: nombre, para qué sirve, quién lo usa, de qué otros sistemas depende (calendario, CRM, correo, telefonía) y cuándo se tocó por última vez. Si la plataforma tiene API, extrae las definiciones y las ejecuciones por código en vez de abrirlas una por una.

Corre el auditor sobre cada definición exportada:

```bash
node scripts/audit.ts flujo.json
```

## Paso 2. Reunir las ejecuciones (y no confiar solo en las últimas)

Muchas plataformas guardan pocas ejecuciones por flujo (por ejemplo, las últimas 20). En un flujo con mucho tráfico eso cubre solo unos minutos. Opciones:

- Filtra por fecha y descarga cada día en vez de mirar "las últimas".
- Haz que los flujos escriban su propio registro en una hoja de cálculo: quién, qué resultado, a qué hora. Es lo que permite reconstruir lo que pasó semanas después.
- Para cada fallo anota: flujo, nodo, hora, código de error y la llamada o evento que lo originó.

## Paso 3. Clasificar cada error

| Tipo | Ejemplos | Quién lo arregla |
|---|---|---|
| **Definición del flujo** | GET en vez de POST, un campo mal mapeado, una condición mal escrita, una fecha vacía | Tú |
| **Conexión** | Un permiso vencido, una clave revocada, una cuenta de correo desconectada | Tú, con la cuenta del servicio |
| **Dato** | El análisis de la llamada dejó un campo vacío, un número desconocido, un formato inesperado | Tú: el flujo debe tolerarlo |
| **Proveedor** | 500, 502, 503 o demoras del otro sistema | El proveedor. Tú reintentas y reportas |

Para distinguir un error del proveedor del propio, mira la hora, el código y el tiempo de la ejecución. Si el mismo endpoint falla para flujos distintos a la misma hora, probablemente es del proveedor.

## Paso 4. Priorizar

| Prioridad | Criterio |
|---|---|
| 1 | La persona final queda sin servicio o con una promesa falsa (cita no creada, mensaje no enviado) |
| 2 | Datos incompletos o incorrectos en el CRM |
| 3 | Fallos que se recuperan solos (reintentos) o que solo ensucian el panel de incidencias |

## Paso 5. Recuperar lo perdido

Si hubo personas afectadas, antes de arreglar el flujo haz la lista de a quién contactar. Con `reconcile` cruzas las citas prometidas contra el calendario:

```bash
node scripts/reconcile.ts prometidas.csv calendario.csv America/Bogota
```

Entrega tres grupos: confirmadas, **por verificar** (la persona tiene cita pero a otra hora) y **a llamar** (no aparece nada), con las de hoy primero. Para que el cruce funcione, normaliza teléfonos y correos y compara las horas como instantes, no como texto.

> Una ejecución fallida no siempre es una cita perdida (el agente puede haber reintentado con éxito), y una exitosa no garantiza que exista. Por eso se cruza contra el calendario.

## Paso 6. Arreglar y verificar

Para cada arreglo:

1. Cambia una sola cosa en el borrador.
2. Prueba con un caso real que había fallado.
3. **Publica y vuelve a revisar la versión publicada**, no solo el borrador.
4. Espera unas ejecuciones reales y confirma que ya no falla.
5. Anótalo en el registro de cambios.

## Paso 7. Documentar

Por cada hallazgo deja: qué pasó, causa, arreglo aplicado (o por qué se dejó en pausa), a quién afectó y qué queda pendiente. Usa la [plantilla de informe](03-plantilla-de-informe.md). Dejar documentado por qué algo **no** se cambió (por ejemplo, un incidente aislado) evita que alguien lo rehaga a ciegas más adelante.

## Cuándo no arreglar

- Un incidente aislado que no se repite: anótalo y vigila.
- Un cambio que arriesga romper algo que hoy funciona y el beneficio es pequeño.
- Un error del proveedor: reporta con endpoint, cantidad de fallos y hora de cada uno, sin credenciales.
