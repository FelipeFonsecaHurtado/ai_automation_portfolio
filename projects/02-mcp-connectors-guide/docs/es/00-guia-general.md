# Guía general: cómo crear un servidor MCP para un CRM o una central telefónica

[← Volver a la guía](../../README.md) · [English](../en/00-general-guide.md)

Un servidor MCP es el puente entre Claude y un sistema de tu empresa. Claude le pide "busca a este cliente" o "muéstrame las extensiones", el servidor llama a la API del sistema y devuelve la respuesta. Estos son los pasos, en el orden en que conviene hacerlos. Los tres capítulos siguientes (FreePBX, Bitrix24 y Freshsales) muestran cómo se aplican en plataformas reales.

> Los ejemplos están basados en implementaciones reales en producción. Los nombres, datos y configuraciones son ficticios.

## Para crear un servidor MCP de un CRM o una central telefónica se necesita

### 1. Decidir qué debe poder hacer Claude (y qué no)

Escribe tres listas antes de tocar código: lo que debe **consultar**, lo que debe **modificar** y lo que **nunca** debe hacer (borrar, cambiar permisos, tocar facturación). Empieza solo con consultas. Todo lo que se agrega después se justifica con un caso de uso concreto.

### 2. Leer la API de la plataforma

Antes de elegir herramientas, responde estas preguntas con la documentación oficial:

- ¿Es REST o GraphQL?
- ¿Cómo se autentica? (API key, OAuth de usuario, OAuth entre máquinas).
- ¿Qué cubre la API y qué solo se puede hacer desde la interfaz web?
- ¿Tiene límites de peticiones o de tamaño?

Lo que la API no cubre no se inventa: se documenta como una guía paso a paso para hacerlo a mano.

### 3. Crear credenciales con permisos mínimos

Crea un **usuario o aplicación dedicada** para el conector, con solo los permisos (scopes) que necesita. Muchas APIs heredan los permisos de quien genera la clave, así que una clave de administrador convierte al conector en administrador. Un usuario dedicado también deja claro en los registros qué hizo el conector.

### 4. Elegir el SDK y el transporte

- **SDK**: el SDK oficial de Python (`pip install mcp`) o el de TypeScript. Esta guía usa Python.
- **Transporte**: para que Claude lo use desde la web, el escritorio o el celular, el servidor tiene que ser **remoto** y hablar *Streamable HTTP*. Se publica en una dirección HTTPS con ruta, por ejemplo `https://mcp.tu-dominio.com/mcp`. Una URL terminada en `/sse` hace que Claude use el transporte SSE, que es el antiguo.
- Claude se conecta **desde los servidores de Anthropic**, no desde tu computador: el servidor debe ser accesible desde internet, aunque sea con una lista de IP permitidas.

### 5. Diseñar las herramientas

La descripción de cada herramienta es lo que lee el modelo para decidir cuándo usarla. Reglas que funcionan:

- **Pocas y curadas.** 10 a 20 herramientas con nombres claros (`search_contacts`, `get_deal`) funcionan mejor que 200 endpoints expuestos uno a uno.
- **Una llamada genérica** (`crm_request`) como salida de emergencia para lo que no tiene herramienta propia, con las mismas protecciones que las demás.
- **Respuestas cortas.** Limita el número de filas y recorta los campos que no se usan; una respuesta enorme llena el contexto del modelo.
- **Errores que se entienden.** Devuelve `{"ok": false, "error": "La plataforma respondió 404: contacto no encontrado"}` en vez de una excepción. El modelo puede explicárselo a la persona.
- Cuando la API es grande y cambia entre módulos (como GraphQL), una alternativa es exponer pocas herramientas que **descubren el esquema solas**: listar operaciones, describir una, leer, escribir.

### 6. Separar lectura de escritura

- Marca cada herramienta con su pista (`readOnlyHint`, `destructiveHint`). Claude las usa para decidir cuándo pedir aprobación.
- Agrega un interruptor `READ_ONLY` en el servidor. Con él activo, las escrituras se rechazan aunque el modelo las pida.
- En la descripción de las herramientas de escritura, pide confirmar con la persona qué se va a guardar.
- Las acciones que cambian el sistema en dos pasos (por ejemplo "guardar" y luego "aplicar") se exponen como herramientas separadas.

### 7. Proteger el servidor

Cualquiera que tenga la URL podría usar tu conector, así que el servidor debe pedir identificación. Claude admite estas opciones:

| Opción | Cuándo usarla |
|---|---|
| **OAuth 2.0** (cada persona inicia sesión con su usuario) | Cuando importa quién hace qué. Es la opción recomendada para equipos. Ver capítulo de Bitrix24. |
| **Credencial fija en un encabezado** (`Authorization: Bearer ...`) | Equipo pequeño con una sola clave. En la documentación de Claude está en beta y disponible para un conjunto limitado de organizaciones; también funciona con otros clientes MCP que permiten enviar encabezados. |
| **Sin autenticación** | Solo para datos públicos. |

Reglas comunes:

- **Nunca recibas la clave en la URL** (`?token=...`): las URL quedan en registros y en el historial.
- La clave de la plataforma y la del servidor van en **variables de entorno**, jamás en el código.
- Compara claves con una función de tiempo constante (`hmac.compare_digest`).
- Si usas OAuth, Claude exige, entre otras cosas, que el servidor responda `401` con un encabezado `WWW-Authenticate` que apunte a los metadatos, que acepte PKCE con S256 y que el redireccionamiento `https://claude.ai/api/mcp/auth_callback` esté permitido.
- Claude no admite el flujo `client_credentials` (un token sin usuario) para autenticarse contra tu servidor. Tu servidor sí puede usarlo hacia la plataforma, como pasa con FreePBX.

### 8. Probar sin tocar el sistema real

Haz una **API simulada** con datos inventados y prueba contra ella:

1. Tests del cliente HTTP (clave incorrecta, 404, límites, escrituras bloqueadas).
2. Tests del servidor por el protocolo MCP real, con cliente y servidor en memoria.
3. Una prueba de punta a punta: arranca el servidor, conéctate con un cliente MCP y llama a una herramienta con la clave buena y con una mala.

La [plantilla](../../template) de esta guía trae las tres.

### 9. Desplegar

- Empaqueta con Docker y corre como usuario no root.
- Despliega en una plataforma con HTTPS (Railway, Fly.io, Render, un VPS con proxy inverso).
- Las claves se configuran como variables de entorno de la plataforma, no dentro de la imagen.
- Expón `/health` sin clave y sin información sensible, para monitoreo.
- Si la plataforma de destino (por ejemplo una central telefónica) está en una red privada, restringe su acceso por IP al servidor del conector. El tráfico de Claude hacia tu servidor sale del rango `160.79.104.0/21`, útil si quieres permitir solo ese origen.

### 10. Conectarlo a Claude

1. En Claude, entra a **Customize → Connectors** y elige **Add custom connector**. En Team y Enterprise lo agrega un Owner desde la configuración de la organización.
2. Escribe la URL del servidor exactamente como la publicaste, con la ruta (`https://.../mcp`).
3. Elige la autenticación que configuraste.
4. Pide algo sencillo ("busca el contacto Alex Demo") y comprueba que Claude llama a la herramienta correcta.

### 11. Operar

- Registra cada llamada (herramienta, hora, resultado), **sin** claves ni datos personales en el registro.
- Rota las claves cada cierto tiempo y siempre que aparezcan en una captura, un chat o un commit.
- Revisa de vez en cuando los permisos del usuario dedicado.
- Anota cada cambio de herramientas con fecha y motivo.

## Referencias

- [Conectores personalizados en Claude (MCP remoto)](https://claude.com/docs/connectors/custom/remote-mcp)
- [Autenticación para conectores](https://claude.com/docs/connectors/building/authentication)
- [SDK de Python para MCP](https://py.sdk.modelcontextprotocol.io/)
- [Especificación de MCP](https://modelcontextprotocol.io)
