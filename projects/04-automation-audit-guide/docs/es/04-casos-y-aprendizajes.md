# Casos y aprendizajes

Cinco situaciones típicas al mantener automatizaciones con agentes de voz. Son composiciones basadas en casos reales, con detalles cambiados.

## 1. Reservas que fallaban siempre, pero el agente decía "confirmada"

**Qué se veía:** durante semanas ninguna reserva de un tipo de sesión llegaba al calendario.
**Causa:** la herramienta usaba GET, así que los datos viajaban en la URL, mientras el flujo los leía del cuerpo. El calendario recibía nombre, correo y fecha vacíos.
**Arreglo:** cambiar a POST, agregar una respuesta para éxito y otra para fallo, activar el modo sincrónico y corregir la zona horaria del invitado.
**Aprendizaje:** un error silencioso se detecta cruzando contra el calendario, no leyendo lo que dijo el agente. El auditor ahora marca `get-con-cuerpo`.

## 2. Recuperar citas perdidas con la plataforma guardando solo 20 ejecuciones

**Qué se veía:** había que saber a quién llamar, pero la plataforma solo conserva las últimas 20 ejecuciones por flujo.
**Qué se hizo:** cruzar los registros que los propios flujos escriben en una hoja contra el export del calendario, normalizando teléfonos, correos y zonas horarias, y quitando duplicados. El resultado fue una lista priorizada (primero las del mismo día).
**Aprendizaje:** una ejecución fallida no siempre es una cita perdida, y una exitosa no garantiza que exista. El dato confiable es el calendario. De ahí sale `reconcile`.

## 3. Un 403 que no era de permisos

**Qué se veía:** el flujo que identifica al llamante fallaba con 403 "no autorizado" cuando el número no estaba registrado.
**Causa:** con un número desconocido la búsqueda devolvía una lista vacía, la URL del segundo paso quedaba sin ID y el CRM respondía 403 a esa ruta.
**Arreglo:** una condición que revisa si existe el ID del primer resultado y, si no, responde "contacto nuevo".
**Aprendizaje:** en una condición de "no existe", **una lista vacía cuenta como existente**; hay que revisar el primer elemento. Y un 403 no siempre es un problema de permisos.

## 4. Una auditoría de decenas de flujos

**Qué se veía:** el panel de incidencias mostraba fallos en muchos flujos sin una causa clara.
**Qué se hizo:** inventariar los flujos con la API de la plataforma, clasificar cada error (definición, conexión o dato), priorizar por impacto en las personas y corregir una herramienta a la vez, verificando cada versión publicada.
**Hallazgos típicos:** una conexión de correo vencida, una zona horaria mal puesta en el calendario, correos corporativos generados con el dominio de otra línea, una fecha vacía que hacía fallar la actualización del CRM y un agente que convertía mal los horarios UTC al hablar.
**Aprendizaje:** revisar solo las últimas ejecuciones no alcanza en flujos con mucho tráfico; hay que filtrar por fecha.

## 5. Una fecha vacía que rompía el CRM

**Qué se veía:** el CRM rechazaba la actualización con 400 porque el análisis posterior a la llamada a veces dejaba vacía la fecha de la entrevista, aunque la cita sí existía.
**Arreglo:** un paso que toma la fecha de la variable y, si viene vacía, la busca en el resumen de la llamada; la convierte a la zona horaria de la persona; y una condición que evita llamar al CRM si no hay fecha por ningún lado.
**Aprendizaje:** todo campo opcional necesita un plan B. Y conviene que el agente reciba la hora local ya calculada, en vez de convertir desde UTC al hablar: es donde más se equivoca.
