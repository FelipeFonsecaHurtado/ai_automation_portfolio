# Ejemplo 2: servidor MCP para el CRM Bitrix24, con inicio de sesión por usuario

[← Volver a la guía](../../README.md) · [Guía general](00-guia-general.md) · [English](../en/02-bitrix24.md)

**Plataforma:** Bitrix24 (CRM, telefonía y canales abiertos) · **API:** REST con OAuth 2.0 · **Autenticación hacia Claude:** OAuth, una sesión por persona

> Ejemplo basado en una implementación real en producción. Los nombres, dominios y datos son ficticios.

## Qué problema resuelve

Consultar y actualizar el CRM (contactos, negocios, llamadas, chats) obligaba a entrar a Bitrix24 a mano. La solución rápida es una clave compartida, pero entonces cualquiera con acceso al conector tiene acceso total y los registros no dicen quién hizo qué. Este diseño hace que **cada persona inicie sesión con su propio usuario** de Bitrix24, y el asistente solo ve y hace lo que ese usuario puede.

## Dos formas de conectarse a Bitrix24

| | Webhook entrante | Aplicación local con OAuth 2.0 |
|---|---|---|
| Qué es | Una URL secreta con los permisos de un usuario fijo | Una aplicación que obtiene tokens en nombre de cada persona |
| Ventaja | Se crea en minutos, sin código de login | Cada quien actúa con sus propios permisos |
| Límite | Todas las llamadas salen como ese usuario. Además, algunos métodos exigen contexto de aplicación y responden `WRONG_AUTH_TYPE` si se llaman por webhook | Más trabajo: hay que implementar el flujo de autorización |
| Para qué | Prototipo de una sola persona | Equipos |

Para un prototipo propio, el webhook basta. Esta guía sigue la ruta de equipos.

## Para crear un servidor MCP de Bitrix24 con login por usuario se necesita

### 1. Una aplicación local en tu portal

Crea una **aplicación local** en tu portal de Bitrix24 con los permisos (scopes) mínimos, por ejemplo `crm`, `telephony`, `imopenlines` y `user`. Anota el `client_id` y el `client_secret`, y registra como dirección de retorno la del servidor MCP.

### 2. Entender los tokens de Bitrix24

Según la documentación oficial:

- Bitrix24 entrega un `access_token` y un `refresh_token`.
- El `access_token` vive **una hora**.
- Para renovarlo se usa el `refresh_token` contra el servidor de autorización `oauth.bitrix.info`. Cada renovación devuelve **un par nuevo**, y hay que **guardar el nuevo `refresh_token` en lugar del anterior**.
- Las llamadas a la API se hacen con el `access_token` en el parámetro `auth` y la dirección base (`client_endpoint`) que devolvió Bitrix24.

### 3. El servidor MCP como puente OAuth

El servidor hace de intermediario entre dos conversaciones de OAuth:

```
Claude  ──OAuth 2.1──▶  Servidor MCP  ──OAuth 2.0──▶  Bitrix24
(cada persona)          (emite sus propios tokens)     (tokens por usuario)
```

Hacia Claude, el servidor tiene que cumplir lo que Claude exige de un servidor con OAuth:

- Responder **`401`** a las peticiones sin sesión, con un encabezado `WWW-Authenticate` que apunte a los **metadatos del recurso** protegido. Claude ignora ese encabezado si viene en un `200`.
- Publicar los **metadatos del servidor de autorización**, aceptar **registro dinámico de clientes** (DCR) y **PKCE con S256**.
- Aceptar la dirección de retorno `https://claude.ai/api/mcp/auth_callback`.
- Responder el endpoint de tokens en menos de 10 segundos, aceptar `application/x-www-form-urlencoded` y devolver `invalid_grant` cuando un refresh token ya no sirva.

Hacia Bitrix24, el servidor guarda la sesión de cada persona (su par de tokens de Bitrix24) y la renueva cuando hace falta.

### 4. Validar a la persona en cada petición

En cada petición se valida el token contra Bitrix24 (por ejemplo, pidiendo el perfil del usuario actual con el método `profile`) y se rechaza si no corresponde a una persona permitida.

### 5. Filtro por dominio de correo

Decisión de diseño: una variable `ALLOWED_EMAIL_DOMAINS` define qué dominios de correo pueden usar el conector. Si el correo del usuario de Bitrix24 no es de un dominio permitido, el servidor lo rechaza, aunque haya podido iniciar sesión en el portal. Eso cubre el caso de invitados externos o cuentas de prueba.

Lleva su prueba unitaria: dominio permitido, dominio distinto, correo vacío y mayúsculas.

### 6. Guardar las sesiones cifradas

Los tokens son credenciales. Guárdalos **cifrados en reposo**, en un volumen persistente (para que sobrevivan a un reinicio) y con la llave de cifrado en una variable de entorno. Genera una llave distinta para firmar los tokens que el servidor emite (JWT) y otra para cifrar.

### 7. Herramientas

Un conjunto curado, de lectura primero:

| Grupo | Ejemplos |
|---|---|
| Contactos | buscar por teléfono o correo, ver, crear, actualizar |
| Negocios | buscar, ver, crear, mover de etapa |
| Línea de tiempo | ver historial, agregar comentario |
| Telefonía | listar llamadas, resumen, registrar una llamada externa |
| Canales abiertos | listar chats activos, ver mensajes, responder, transferir, cerrar |
| Genérica | una llamada libre a cualquier método REST |

Las etapas de los negocios son identificadores (`NEW`, `WON`, `C3:PREPARATION`), así que se agrega una herramienta que lista los embudos con sus nombres, para que el modelo no adivine. Las que escriben, envían mensajes o transfieren chats piden aprobación y se describen como tales.

### 8. Pruebas

- Una prueba automatizada del flujo completo: registro del cliente, inicio de sesión, renovación de token y llamada a **todas** las herramientas.
- Alta y desactivación de un usuario de prueba en el portal, para comprobar que el filtro de dominio y la revocación funcionan.

### 9. Despliegue y conexión

- Docker, HTTPS y un volumen para las sesiones.
- En Claude: **Customize → Connectors → Add custom connector**, con la URL del servidor. La autenticación se detecta sola.
- Otros clientes MCP (por ejemplo ChatGPT) se conectan a la misma URL con su propio flujo; puede requerir registrar su dirección de retorno en el servidor.

## Errores comunes

| Síntoma | Causa probable | Solución |
|---|---|---|
| `expired_token` (401) | El `access_token` venció (dura una hora) | Renovar con el `refresh_token` y guardar el par nuevo |
| `WRONG_AUTH_TYPE` (403) | El método exige contexto de aplicación y se llamó por webhook | Usar el token OAuth de la aplicación |
| "Couldn't reach the MCP server" en Claude | Faltan los metadatos o el `401` no apunta a ellos | Revisar el encabezado `WWW-Authenticate` y las rutas `/.well-known/` |
| Error de redirección al conectar desde otro cliente | La dirección de retorno de ese cliente no está permitida | Registrarla en el servidor de autorización |
| Un secreto aparece en una captura de pantalla | Fuga | **Regenera** el `client_secret` y las llaves JWT: borrar la captura no basta |

## Referencias

- [Bitrix24: protocolo OAuth 2.0 completo](https://apidocs.bitrix24.com/settings/oauth/index.html)
- [Bitrix24: renovación automática de tokens](https://apidocs.bitrix24.com/settings/oauth/auto-renewal.html)
- [Bitrix24: autorización en REST (webhooks y OAuth)](https://apidocs.bitrix24.com/settings/how-to-call-rest-api/authorization.html)
- [Claude: autenticación para conectores](https://claude.com/docs/connectors/building/authentication)
