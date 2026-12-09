# Ejemplo 3: servidor MCP para el CRM Freshsales (Freshworks CRM)

[← Volver a la guía](../../README.md) · [Guía general](00-guia-general.md) · [English](../en/03-freshsales.md)

**Plataforma:** Freshsales (Freshworks CRM) · **API:** REST con API key · **Autenticación hacia Claude:** clave fija en encabezado

> Ejemplo basado en una implementación real en producción. Los nombres, dominios y datos son ficticios.

## Qué problema resuelve

Que Claude pueda consultar y actualizar un CRM de ventas (buscar contactos, ver negocios, dejar notas, crear tareas y citas) sin pasar por intermediarios de terceros, con herramientas elegidas por ti y un modo de solo lectura.

Es el ejemplo más simple de los tres: una API REST, una sola clave y ninguna sesión por persona. Por eso la [plantilla](../../template) de esta guía está pensada con la misma forma.

## Para crear un servidor MCP de Freshsales se necesita

### 1. La clave de API y la dirección de tu cuenta

En Freshsales, abre **Profile settings → API settings**. Ahí aparecen dos datos:

- La **API key** del usuario.
- El **bundle alias**, que forma la dirección base de la API: `https://TU_ALIAS.myfreshworks.com/crm/sales/api`.

La clave **hereda los permisos del usuario que la genera**. Por eso conviene un **usuario dedicado para Claude** con un rol limitado, en lugar de la clave de un administrador.

### 2. Cómo se autentica la API

Freshsales no usa `Bearer` ni autenticación básica. La clave va en el encabezado `Authorization` con esta forma exacta:

```http
Authorization: Token token=TU_API_KEY
```

Una prueba rápida desde la terminal, antes de escribir código:

```bash
curl -H "Authorization: Token token=CAMBIAR_AQUI_TU_API_KEY" \
     -H "Content-Type: application/json" \
     "https://CAMBIAR_AQUI_TU_ALIAS.myfreshworks.com/crm/sales/api/leads/1"
```

- `401` indica que el encabezado falta o es incorrecto. Revisa también que el *alias* corresponda a la cuenta de esa clave: una clave válida contra el alias equivocado falla igual.
- `404` indica una ruta o un ID que no existe.

La API no tiene versiones, así que no hay encabezado de versión que enviar.

### 3. Elegir las herramientas

Un conjunto curado y pequeño, en el que cada herramienta hace una cosa:

| Grupo | Herramientas |
|---|---|
| Búsqueda | buscar en todo el CRM |
| Contactos y cuentas | ver, crear, actualizar |
| Negocios y leads | ver, crear, actualizar |
| Actividad | agregar nota, crear tarea, crear cita |
| Genérica | una llamada a cualquier endpoint de la API |

### 4. Modo solo lectura

Una variable `READ_ONLY` hace que cualquier escritura se rechace dentro del servidor. En modo lectura, la herramienta genérica solo acepta `GET`. Empieza siempre así y cambia a escritura cuando hayas probado.

Las herramientas que escriben piden permiso en Claude y su descripción indica confirmar el texto con la persona antes de guardarlo.

### 5. Construir y probar

Parte de la [plantilla](../../template): ya trae el cliente, las herramientas, el modo solo lectura y una API simulada con el mismo estilo de autenticación (`Token token=...`).

- Cambia las rutas del cliente por las de Freshsales.
- Prueba con una **API simulada** que imite la autenticación y los errores (clave incorrecta, solo lectura, errores 4xx y 5xx), antes de probar con la cuenta real.
- Después, prueba contra la cuenta real con **una consulta de lectura**.

### 6. Proteger el servidor

El servidor se identifica ante Claude con una clave propia (`MCP_SERVER_TOKEN`), distinta de la de Freshsales. Ninguna de las dos viaja en la URL. Si necesitas que cada persona se identifique, usa el diseño con OAuth del capítulo de Bitrix24.

### 7. Desplegar y conectar

Docker en una plataforma con HTTPS, variables de entorno para las dos claves y el alias, y conexión desde **Customize → Connectors → Add custom connector** con la URL `https://.../mcp`.

## Errores comunes

| Síntoma | Causa probable | Solución |
|---|---|---|
| `401` aunque la clave es correcta | Se envió `Bearer` en vez de `Token token=` | Usar el formato exacto del encabezado |
| `401` con la clave correcta y formato correcto | El alias no corresponde a esa cuenta | Copiar la clave y el alias de la misma pantalla de *API settings* |
| Claude ve más datos de los esperados | La clave es de un usuario con rol amplio | Crear un usuario dedicado con rol limitado |
| Una escritura "funciona" pero no se guarda | El servidor está en `READ_ONLY=true` y el error no se mostró | Devolver siempre el error al modelo y avisar a la persona |

## Referencias

- [Freshsales: documentación de la API](https://developer.freshsales.io/api/)
