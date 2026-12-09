# Ejemplo 1: servidor MCP para una central telefónica FreePBX

[← Volver a la guía](../../README.md) · [Guía general](00-guia-general.md) · [English](../en/01-freepbx.md)

**Plataforma:** FreePBX (central telefónica basada en Asterisk) · **API:** GraphQL con OAuth 2.0 entre máquinas · **Autenticación hacia Claude:** clave fija en encabezado

> Ejemplo basado en una implementación real en producción. Los nombres, direcciones y datos son ficticios.

## Qué problema resuelve

Configurar extensiones, rutas entrantes y grupos de timbrado en la interfaz web es lento cuando hay muchas centrales o muchos cambios. Con un conector, una persona le pide a Claude "crea la extensión 2045 para Ana y agrégala al grupo de ventas", y Claude consulta, propone el cambio, pide confirmación y lo aplica.

## Para crear un servidor MCP de FreePBX se necesita

### 1. El módulo API en la central

La API de FreePBX viene en el módulo **API**. Se instala o se actualiza desde la consola de la central:

```bash
fwconsole ma install api
```

La API GraphQL de FreePBX no cubre todos los módulos: en la propia documentación de FreePBX se aclara que se fue ampliando poco a poco. Revisa antes qué módulos te interesan.

### 2. Una aplicación API de tipo máquina a máquina

En la interfaz web, en **Connectivity → API**, crea una **aplicación** de tipo *Machine-to-Machine* (credenciales de cliente). Es el tipo pensado para procesos automáticos sin una persona delante.

- Copia el **Client ID** y el **Client Secret** en el momento. El secreto solo se muestra al crear la aplicación; si lo pierdes, se regenera y el anterior deja de servir.
- Asigna solo los **scopes** necesarios. Para GraphQL se usa el scope `gql`. Si luego quieres limitar más, el *Scope Visualizer* del propio módulo muestra qué permite cada uno.

### 3. Obtener un token

El servidor MCP pide un token a la dirección de token de tu central (`.../admin/api/api/token`; el panel de la aplicación muestra las direcciones exactas) con el flujo `client_credentials`:

```bash
curl -X POST "https://tu-pbx.ejemplo.com/admin/api/api/token" \
  -d "grant_type=client_credentials" \
  -d "client_id=CAMBIAR_AQUI_CLIENT_ID" \
  -d "client_secret=CAMBIAR_AQUI_CLIENT_SECRET" \
  -d "scope=gql"
```

La respuesta trae un `access_token` con vencimiento. El servidor lo guarda en memoria y lo renueva antes de que expire, en lugar de pedir uno nuevo en cada llamada.

### 4. Un cliente GraphQL con introspección

Las consultas van a `.../admin/api/api/gql` con `Authorization: Bearer <token>`. Como el esquema es grande y cambia según los módulos instalados, no conviene escribir una herramienta por operación. El diseño que mejor funcionó:

| Herramienta | Qué hace |
|---|---|
| `pbx_list_operations` | Lista las consultas y mutaciones disponibles (con filtro por palabra: "extension", "ringgroup", "firewall") |
| `pbx_describe_operation` | Muestra los argumentos de una operación antes de usarla |
| `pbx_read` | Ejecuta una consulta y recorta la respuesta (el servidor arma solo los campos) |
| `pbx_write` | Ejecuta una mutación |
| `pbx_apply_config` | Aplica la configuración pendiente |

Las operaciones se descubren con la introspección estándar de GraphQL, por ejemplo:

```graphql
{ __schema { queryType { fields { name description } } } }
```

Así el conector sigue funcionando cuando se agregan módulos o se actualiza la central, sin reescribirlo.

### 5. Confirmación antes de cada cambio

En FreePBX muchos cambios **no se activan hasta aplicar la configuración** (*Apply Config*). Eso permite un flujo seguro de tres pasos:

1. Claude explica exactamente qué va a cambiar.
2. La persona confirma; recién entonces se llama a `pbx_write`.
3. Al terminar, Claude pregunta si se aplica la configuración y solo entonces llama a `pbx_apply_config`.

Reglas adicionales: nunca borrar nada sin confirmación explícita, y nunca mostrar contraseñas de extensiones o troncales si la persona no las pide.

### 6. Una guía para lo que la API no cubre

Cuando algo no está en la API (por ejemplo ciertos tipos de troncales, colas o rutas salientes), el servidor no inventa una mutación. Devuelve una **guía paso a paso** con los valores exactos para copiar en la interfaz web. Una plantilla de pedido estandariza qué datos se piden para cada tipo de proyecto.

### 7. Sin acceso al sistema operativo de la central

Decisión de diseño: el conector **no usa SSH** ni ejecuta comandos en la central. Solo habla con la API, con los permisos de la aplicación. Si algo requiere consola, se le entrega a la persona como instrucción.

### 8. Certificado HTTPS válido

Si la central usa un certificado que Python no reconoce, la solución correcta es instalar la cadena de certificación (o agregar tu CA al conector), **no desactivar la verificación TLS**. Desactivarla sirve para una prueba rápida, pero deja pasar a cualquiera en medio de la conexión: pendiente a corregir antes de usarlo en serio.

### 9. Red y despliegue

- Despliega el conector con Docker en una plataforma con HTTPS.
- En el cortafuegos de la central, permite el puerto de la API **solo desde la IP del conector**.
- Guarda `Client ID`, `Client Secret` y la clave del servidor MCP como variables de entorno.

## Errores comunes

| Síntoma | Causa probable | Solución |
|---|---|---|
| `invalid_client` al pedir el token | Credenciales mal copiadas o regeneradas | Regenera las credenciales y actualiza las variables de entorno |
| El token funciona pero la consulta falla por permisos | El scope no incluye ese módulo | Revisa los scopes de la aplicación en el *Scope Visualizer* |
| La mutación responde bien pero la central no cambia | Falta aplicar la configuración | Llama a `pbx_apply_config` tras confirmar con la persona |
| Una operación que esperabas no aparece | El módulo no tiene soporte GraphQL | Entrega la guía manual en lugar de forzarla |

## Referencias

- [FreePBX: soporte de GraphQL en la versión 15](https://www.freepbx.org/graphql-support-in-freepbx-15/)
- [FreePBX: autenticación OAuth 2.0 de la API](https://sangomakb.atlassian.net/wiki/spaces/FP/pages/10519110)
- [FreePBX: tutorial de provisionamiento con GraphQL](https://sangomakb.atlassian.net/wiki/spaces/FCD/pages/10354832/FreePBX+GraphQL+Provisioning+Tutorial)
