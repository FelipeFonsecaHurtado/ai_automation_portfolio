# Registro de cambios / Changelog

Formato: [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Versiones: [SemVer](https://semver.org/lang/es/).

## [Sin publicar / Unreleased]

### Agregado / Added
- **07** Métricas de llamadas de un agente de voz: cruza lo que dijo el agente con lo que hizo la herramienta, detecta citas fantasma, transferencias sin respuesta y bucles (18 tests). *Voice agent call metrics: cross-checks what the agent said against what the tool did; finds ghost bookings, unanswered transfers and loops.*
- **08** Comparar la configuración de una central y recuperar lo borrado: diferencias entre inventarios y un plan con lo restaurado, lo deducido (a verificar) y lo que se pregunta (13 tests). *PBX configuration diff and recovery plan: restored, deduced (to verify) and ask-first values.*
- **09** Pruebas de regresión para agentes de voz: revisa transcripciones de llamadas contra 8 reglas de comportamiento y escenarios que declaran las violaciones esperadas (17 tests). *Voice agent regression tests: checks call transcripts against 8 behavior rules, with scenarios that declare expected violations.*
- **10** Calculadora de costo de un agente de voz frente a un equipo humano: ahorro, costo por cita, punto de equilibrio y sensibilidad a las transferencias; dice cuándo no conviene; con `--llamadas` mide las tasas reales en un CSV de llamadas del proyecto 07 (22 tests). *Voice agent cost calculator: savings, cost per booking, break-even and transfer-rate sensitivity; says when it does not pay off; with `--calls` it measures the real rates from a project 07 call CSV.*
- **11** Dimensionador de personal con Erlang C: personas necesarias por franja horaria para un nivel de servicio, con tope de ocupación y shrinkage, y comparación con un agente de voz que contesta primero; comprobado contra una implementación independiente (23 tests). *Erlang C staffing calculator: people needed per time slot for a service level, with occupancy cap and shrinkage, and a comparison with a voice agent answering first; checked against an independent implementation.*
- **12** Prompts modelo para agentes de voz: cinco casos (ventas, precalificación, soporte, atención al cliente, confirmación de citas) en español e inglés, cada uno como plantilla para copiar y pegar con marcas «CAMBIA AQUÍ» y como ejemplo ya lleno, generados desde una sola fuente; guía de 13 secciones indispensables y validador y 20 llamadas de prueba revisadas con el proyecto 09 (39 tests). *Model voice-agent prompts: five cases in Spanish and English, each as a copy-and-paste template with “CHANGE HERE” marks and as a filled-in example, generated from a single source; guide of 13 indispensable sections a validator and 20 test calls checked with project 09.*
- **13** Reporte diario automático con skill: el código lee una base SQLite, valida que los datos estén completos, calcula el reporte siempre igual y se niega a dar cifras con datos no confiables; la IA solo redacta el resumen con una skill (ES/EN) y un verificador comprueba que cada cifra exista en el informe (54 tests). *Automated daily report with a skill: code reads a SQLite database, validates the data is complete, calculates the report the same way every time and refuses to give figures on unreliable data; the AI only writes the summary using a skill (ES/EN) and a verifier checks every figure exists in the report.*
- **14** Mesa de soporte con IA en n8n: flujo importable que identifica al cliente por su correo, oculta datos privados, pide a Claude un borrador con formato fijo y deja que el código decida si se envía, se cambia de etapa o lo atiende una persona; viene en modo borrador. Incluye las tablas de ejemplo, un banco de pruebas que ejecuta el código de cada nodo fuera de n8n con respuestas de IA simuladas, una revisión de consistencia y 18 roturas provocadas que las pruebas deben detectar (92 tests). La copia no se ha importado en n8n y el flujo original aún no tiene resultados. *AI support desk in n8n: importable flow that identifies the customer by email, masks private data, asks Claude for a draft in a fixed format and lets code decide whether to send it, move the stage or hand it to a person; ships in draft mode. Includes sample tables, a harness that runs every node's code outside n8n with simulated AI answers, a consistency checker and 18 deliberate breakages the tests must catch. The copy has not been imported into n8n and the original flow has no results yet.*

### Cambiado / Changed
- **03** Ahora con 10 herramientas: `cancel_appointment` y `reschedule_appointment` (63 tests). El ID de la cita se busca solo entre las citas del paciente, un horario ocupado no mueve la cita actual y reintentar es seguro. *03 now has 10 tools: cancel and reschedule; the appointment ID is resolved only among the patient's own appointments, a taken slot leaves the current appointment untouched, and retries are safe.*

## [1.0.0] · 2026-12-09

Primera versión etiquetada del portafolio: 6 proyectos, 194 pruebas automáticas, CI con escaneo de secretos.
*First tagged release: 6 projects, 194 automated tests, CI with secret scanning.*

### Proyectos / Projects
- **01** Voice callback scheduler: de «llámame mañana por la tarde» a una fecha exacta con zona horaria (35 tests).
- **02** Guía de conectores MCP (ES/EN) y plantilla ejecutable (22 tests).
- **03** Agente de voz para citas médicas: 8 herramientas, corrección de IDs, reintentos y agenda idempotente; flujo n8n (48 tests).
- **04** Auditoría de flujos de automatización: guía, auditor de flujos n8n y cruce de citas prometidas contra el calendario (26 tests).
- **05** Agendamiento de entrevistas con agente de voz: reserva con respuesta real y llamada a la hora de la cita (45 tests).
- **06** Guía de prompts para agentes de voz y revisor de prompts, también en el navegador (18 tests).

### Corregido tras la auditoría / Fixed after the audit
- Una fecha imposible (31 de febrero) ya no se convierte en silencio en otra fecha; la hora que no existe en el salto de primavera pasa a la siguiente (2:30 → 3:30) y la repetida de otoño toma la primera (01 y 05).
- El revisor de prompts marca instrucciones que contradicen las reglas («di que quedó agendada aunque la herramienta falle»).
- CI con permisos mínimos, acciones fijadas por versión exacta y Dependabot (solo menores y parches).

### Agregado / Added
- Página web del revisor de prompts (`docs/prompt-checker/`), con versión ES/EN.
- Capturas de la salida real de cada proyecto en los README (`npm run`…; regenerables con `tools/make-screenshots.sh`).
- Tabla de proyectos en inglés en el README raíz e insignia de CI.
