// Archivo generado por scripts/build-web.mjs a partir de src/. No editar a mano.
const any = (norm, patterns) => patterns.some((p) => p.test(norm));
const hasHeading = (ctx, patterns) => ctx.headings.some((h) => patterns.some((p) => p.test(h)));
/** Frases que le piden al agente hacer justo lo contrario de las reglas. Se buscan en el texto normalizado. */
const CONTRADICTIONS = [
    /(aunque|incluso si|a pesar de que|even if|even though|regardless of whether)[^.\n]{0,60}(herramienta|tool|sistema|system)[^.\n]{0,40}(falle|fallo|falla|fail|error|no respond|does not respond|doesn't respond)/,
    /(no te preocupes|no importa|no hace falta|no es necesario|don't worry|no need|it doesn't matter)[^.\n]{0,50}(copiar|copy|exact|\bids?\b|llamar la herramienta|call the tool)/,
    /\b(cambia|modifica|corrige|change|modify|fix)\b[^.\n]{0,20}\b(los )?(ids?|identificadores?)\b/,
    /\b(inventa|inventalo|adivina|invent it|make up|make it up)\b/,
    /\b(ignora|ignore|omite|skip)\b[^.\n]{0,30}\b(errores?|fallos?|errors?|failures?)\b/,
    /(responde|respondele|answer)[^.\n]{0,40}(lo mejor que puedas|as best you can|cualquier pregunta medica|any medical question)/,
    /(di|dile|say|tell)[^.\n]{0,30}(te transfiero|i'?ll transfer you)[^.\n]{0,30}(y espera|and wait)/,
];
export function findContradictions(norm) {
    return CONTRADICTIONS.map((re) => re.exec(norm)?.[0]).filter((m) => m !== undefined);
}
/**
 * Cada regla sale de un fallo que se vio en llamadas reales.
 * Las comprobaciones son heurísticas (buscan la idea, en español o en inglés):
 * sirven para no olvidar cosas, no para reemplazar una llamada de prueba.
 */
export const RULES = [
    {
        id: "estructura-secciones",
        severity: "medium",
        title: {
            es: "El prompt tiene secciones con título (rol, herramientas, reglas, flujo, escalamiento)",
            en: "The prompt has titled sections (role, tools, rules, flow, escalation)",
        },
        fix: {
            es: "Ordénalo en secciones con título: Rol y objetivo, Tono, Contexto, Pronunciaciones, Herramientas, Reglas, Flujo y Escalamiento.",
            en: "Organize it into titled sections: Role & Objective, Tone, Context, Pronunciations, Tools, Rules, Flow and Escalation.",
        },
        passes: (_p, ctx) => {
            const groups = [
                [/\b(rol|role|identidad|identity|objetivo|objective)\b/],
                [/\b(herramienta|tool)/],
                [/\b(regla|rule|restriccion|constraint)/],
                [/\b(flujo|flow|conversation)/],
            ];
            return groups.every((g) => hasHeading(ctx, g));
        },
    },
    {
        id: "anuncio-igual-accion",
        severity: "high",
        title: {
            es: "Si el agente dice «un momento, lo verifico», llama la herramienta en ese mismo turno",
            en: "If the agent says “one moment, let me check”, it calls the tool in that same turn",
        },
        fix: {
            es: "Agrega: «Si anuncias una acción, ejecuta la herramienta en el mismo turno. Si no vas a llamar nada, no digas frase de espera.» Sin esto el agente se queda callado esperando al cliente.",
            en: "Add: “If you announce an action, call the tool in the same turn. If you won't call anything, don't say a waiting phrase.” Without it the agent goes silent waiting for the caller.",
        },
        passes: (_p, ctx) => !ctx.usesTools ||
            any(ctx.norm, [
                /(mismo turno|ese turno|same turn|in that turn|immediately call|llama.{0,40}de inmediato|call.{0,40}immediately|right after)/,
            ]),
    },
    {
        id: "transferencia-real",
        severity: "high",
        title: {
            es: "«Te transfiero» solo se dice junto con la herramienta de transferencia, y hay plan si falla",
            en: "“I'll transfer you” is only said together with the transfer tool, and there is a plan if it fails",
        },
        fix: {
            es: "Agrega: «Nunca digas que transfieres sin ejecutar la herramienta en ese turno. Si sigues hablando después de llamarla, la transferencia falló: dilo una vez y ofrece seguir ayudando.»",
            en: "Add: “Never say you are transferring without running the tool in that turn. If you are still talking after calling it, the transfer failed: say so once and offer to keep helping.”",
        },
        passes: (_p, ctx) => !ctx.mentionsTransfer ||
            (any(ctx.norm, [/(sin ejecutar|nunca digas|never say|without (running|calling|executing)|ejecuta la herramienta|run the transfer|call the transfer)/]) &&
                any(ctx.norm, [/(transferencia (no )?(funciono|fallo)|transfer (did not|didn't|fails|failed)|no logr[eé] transferir|if the transfer|si la transferencia|sigues en la conversacion|still (in|on) the)/])),
    },
    {
        id: "no-confirmar-sin-herramienta",
        severity: "high",
        title: {
            es: "No se confirma una cita, reserva o registro si la herramienta no respondió con éxito",
            en: "A booking or record is never confirmed unless the tool returned success",
        },
        fix: {
            es: "Agrega: «Nunca digas que quedó agendado/registrado si la herramienta no devolvió éxito en ESTA llamada.» Es la regla que evita las citas fantasma.",
            en: "Add: “Never say it is booked/saved unless the tool returned success in THIS call.” It is the rule that prevents phantom appointments.",
        },
        passes: (_p, ctx) => !ctx.usesTools ||
            any(ctx.norm, [
                /(nunca|no).{0,60}(quedo|quedado|agendad|confirmad|registrad|confirm|book|saved|schedul).{0,120}(herramienta|tool).{0,80}(exito|exitos|success|succe)/,
                /(herramienta|tool).{0,80}(no devolvio|no respondio|did not return|didn't return|fails?|falla).{0,120}(no digas|nunca|never|don't|do not)/,
                /(only|solo|solamente).{0,60}(after|despues|cuando).{0,80}(success|exito|exitos)/,
            ]),
    },
    {
        id: "fallo-de-herramienta",
        severity: "high",
        title: {
            es: "Hay una regla para cuando una herramienta falla (reintentar máximo 2 veces y luego escalar)",
            en: "There is a rule for when a tool fails (retry at most twice, then escalate)",
        },
        fix: {
            es: "Agrega: «Si una herramienta falla, reintenta una vez sin narrarlo; si falla dos veces, di que no pudiste completarlo y aplica el escalamiento.»",
            en: "Add: “If a tool fails, retry once without narrating it; if it fails twice, say you could not complete it and follow the escalation.”",
        },
        passes: (_p, ctx) => !ctx.usesTools ||
            any(ctx.norm, [
                /(falla|fallo|error|fails|failed|failure).{0,160}(dos veces|2 intentos|twice|two (tries|attempts)|reintent|retry)/,
                /(reintent|retry).{0,160}(falla|fallo|fails|failed)/,
            ]),
    },
    {
        id: "ids-exactos",
        severity: "high",
        title: {
            es: "Los IDs que devuelve una herramienta se copian exactos y no se dicen en voz alta",
            en: "IDs returned by a tool are copied exactly and never spoken aloud",
        },
        fix: {
            es: "Agrega: «Copia los IDs exactamente como los devolvió la herramienta (sin cambiar ni un carácter) y nunca los leas al cliente.» Los modelos mezclan caracteres en IDs largos.",
            en: "Add: “Copy IDs exactly as the tool returned them (not a single character changed) and never read them to the caller.” Models scramble characters in long IDs.",
        },
        passes: (_p, ctx) => !ctx.usesTools ||
            any(ctx.norm, [
                /(\bid\b|identificador|doctor_id|patient_id|encounter_id|appointment_id).{0,160}(exact|tal cual|sin cambiar|verbatim|as returned|character)/,
                /(copia|copy|usa|use).{0,80}(exact|tal cual|verbatim).{0,80}(\bid|identificador)/,
            ]),
    },
    {
        id: "pronunciaciones",
        severity: "medium",
        title: {
            es: "Hay una sección de pronunciación (teléfonos, correos, fechas, horas, precios)",
            en: "There is a pronunciation section (phone numbers, emails, dates, times, prices)",
        },
        fix: {
            es: "Agrega «Pronunciaciones» con ejemplos de entrada → salida: teléfonos en grupos, «@» como «arroba», horas en palabras, precios en palabras.",
            en: "Add a “Pronunciations” section with input → output examples: phone numbers in groups, “@” as “at”, times and prices in words.",
        },
        passes: (_p, ctx) => {
            const heading = hasHeading(ctx, [/(pronunci|pronunciation)/]);
            const examples = any(ctx.norm, [/(arroba|\bat\b.*\bdot\b|\bdot\b)/]) && any(ctx.norm, [/(telefono|phone|numero|number)/]);
            return heading && examples;
        },
    },
    {
        id: "turnos-cortos",
        severity: "medium",
        title: {
            es: "Pide turnos cortos y una sola pregunta por turno",
            en: "Asks for short turns and one question per turn",
        },
        fix: {
            es: "Agrega: «1 o 2 frases cortas por turno. Una sola pregunta por turno.» Por teléfono nadie recuerda tres preguntas seguidas.",
            en: "Add: “1 or 2 short sentences per turn. One question per turn.” Nobody remembers three questions in a row over the phone.",
        },
        passes: (_p, ctx) => any(ctx.norm, [/(una sola pregunta|una pregunta por turno|one question (per|at a|each)|only one question|single question)/]) &&
            any(ctx.norm, [/(frases cortas|oraciones cortas|1 o 2|one or two|short (sentences|turns|responses))/]),
    },
    {
        id: "datos-ya-dichos",
        severity: "medium",
        title: {
            es: "No vuelve a preguntar lo que la persona ya dijo",
            en: "Never re-asks what the caller already said",
        },
        fix: {
            es: "Agrega: «Extrae de cada frase todo lo que la persona ya dio y no se lo vuelvas a preguntar.»",
            en: "Add: “Extract everything the caller already gave and do not ask for it again.”",
        },
        passes: (_p, ctx) => any(ctx.norm, [
            /(no (le |lo )?vuelv.{0,40}(preguntar|pidas|pedir)|nunca vuelv.{0,40}preguntar|ya (dijo|dio|menciono))/,
            /(do not|don't|never) (re-?ask|repeat (a )?question|ask again)|already (said|gave|provided|answered)/,
        ]),
    },
    {
        id: "no-repetir-en-circulo",
        severity: "medium",
        title: {
            es: "Corta los bucles: tras 2 fallos o 2 rechazos escala en vez de repetir",
            en: "Breaks loops: after 2 failures or 2 refusals it escalates instead of repeating",
        },
        fix: {
            es: "Agrega: «Si una búsqueda falla dos veces o la persona rechaza dos veces lo que ofreces, no repitas: escala.»",
            en: "Add: “If a lookup fails twice or the caller refuses your offer twice, do not repeat: escalate.”",
        },
        passes: (_p, ctx) => any(ctx.norm, [
            /(circulo|bucle|tercera vez|segunda vez|dos veces|twice|third time|loop|in circles|two (failed|attempts|tries))/,
        ]) && any(ctx.norm, [/(escal|transfer|human|persona|agente humano)/]),
    },
    {
        id: "hora-con-herramienta",
        severity: "high",
        title: {
            es: "La fecha y hora actuales salen de una herramienta, no de la memoria del modelo",
            en: "The current date and time come from a tool, not from the model's memory",
        },
        fix: {
            es: "Agrega una herramienta de hora actual (por ejemplo get_current_time) y la regla «antes de consultar agenda, pide la hora». Los modelos no saben qué día es.",
            en: "Add a current-time tool (for example get_current_time) and the rule “check the time before querying a calendar”. Models do not know what day it is.",
        },
        passes: (_p, ctx) => {
            const talksAboutDates = any(ctx.norm, [/(fecha|hora|agenda|cita|calendar|appointment|schedule|callback|disponibilidad|availability)/]);
            return !talksAboutDates || any(ctx.norm, [/(get_current_time|current_time|hora actual|fecha actual|current (date|time))/]);
        },
    },
    {
        id: "offset-horario-fijo",
        severity: "medium",
        title: {
            es: "No escribe un desfase UTC fijo (cambia con el horario de verano)",
            en: "Does not hard-code a fixed UTC offset (it changes with daylight saving)",
        },
        fix: {
            es: "Quita «UTC-7/UTC-8» del prompt y delega la conversión a una herramienta o al servidor. Un desfase escrito se vuelve un error el día que cambia la hora.",
            en: "Remove “UTC-7/UTC-8” from the prompt and delegate conversion to a tool or the server. A written-down offset becomes a bug the day the clocks change.",
        },
        passes: (_p, ctx) => !/utc\s?[-+]\s?\d/.test(ctx.norm) && !/gmt\s?[-+]\s?\d/.test(ctx.norm),
    },
    {
        id: "variables-sin-llenar",
        severity: "high",
        title: {
            es: "No deja variables {{doble llave}} (la plataforma solo llena {llave simple})",
            en: "Leaves no {{double-brace}} variables (the platform only fills {single-brace})",
        },
        fix: {
            es: "Cambia {{variable}} por {variable}. Las de doble llave llegan como «NOT SET» y el agente las lee en voz alta.",
            en: "Change {{variable}} to {variable}. Double-brace ones arrive as “NOT SET” and the agent reads them out loud.",
        },
        passes: (p) => !/\{\{[^}]+\}\}/.test(p),
    },
    {
        id: "condiciones-de-salida",
        severity: "medium",
        title: {
            es: "Cada paso del flujo dice cuándo termina (condición de salida)",
            en: "Each flow step says when it ends (exit condition)",
        },
        fix: {
            es: "En cada paso agrega «Sale cuando…» (por ejemplo: «Sale cuando tengas el sí explícito y la herramienta respondió con éxito»).",
            en: "Add “Exit when…” to every step (for example: “Exit when you have an explicit yes and the tool returned success”).",
        },
        passes: (_p, ctx) => any(ctx.norm, [/(sale cuando|salida:|exit when|exit condition|condicion de salida|avanza cuando|move on when)/]),
    },
    {
        id: "fuera-de-tema",
        severity: "low",
        title: {
            es: "Define qué hacer con temas fuera de alcance (médicos, legales, ajenos)",
            en: "Defines what to do with out-of-scope topics (medical, legal, unrelated)",
        },
        fix: {
            es: "Agrega una frase de redirección fija: «Por esta línea solo puedo ayudarte con… ¿Continuamos?».",
            en: "Add a fixed redirect line: “On this line I can only help with… Shall we continue?”.",
        },
        passes: (_p, ctx) => any(ctx.norm, [/(fuera de tema|fuera de alcance|ajenos|no relacionad|out of scope|off-?topic|unrelated|solo puedo ayudar|can only help)/]),
    },
    {
        id: "cierre-y-colgar",
        severity: "medium",
        title: {
            es: "Define el cierre y cuándo colgar (acción silenciosa, sin hablar después)",
            en: "Defines the closing and when to hang up (silent action, no speech after)",
        },
        fix: {
            es: "Agrega: «Cuando no necesite nada más, despídete en una frase y usa la herramienta de colgar en silencio. Después no generes audio.»",
            en: "Add: “When they need nothing else, say goodbye in one sentence and use the hang-up tool silently. Do not speak afterwards.”",
        },
        passes: (_p, ctx) => any(ctx.norm, [/(colgar|end[_ ]call|hang up|hang-up|finaliza la llamada|terminar la llamada)/]),
    },
    {
        id: "sin-narrar-herramientas",
        severity: "low",
        title: {
            es: "Prohíbe narrar pasos internos («voy a usar la herramienta…»)",
            en: "Forbids narrating internal steps (“I'm going to use the tool…”)",
        },
        fix: {
            es: "Agrega: «Nunca narres herramientas, reglas ni pasos internos; di solo lo que la persona necesita oír.»",
            en: "Add: “Never narrate tools, rules or internal steps; say only what the caller needs to hear.”",
        },
        passes: (_p, ctx) => !ctx.usesTools || any(ctx.norm, [/(nunca narres|no narres|sin narrar|no digas.{0,40}herramienta|never narrate|do not narrate|don't narrate|internal steps|pasos internos)/]),
    },
    {
        id: "escalamiento-y-horario",
        severity: "medium",
        title: {
            es: "El escalamiento a una persona considera el horario (qué decir fuera de horario)",
            en: "Escalation to a person accounts for business hours (what to say after hours)",
        },
        fix: {
            es: "Agrega los dos caminos: dentro de horario → transferir; fuera de horario → decir el horario de atención y ofrecer otra ayuda.",
            en: "Add both paths: inside hours → transfer; outside hours → state the opening hours and offer other help.",
        },
        passes: (_p, ctx) => !ctx.mentionsTransfer || any(ctx.norm, [/(fuera de horario|horario habil|outside (business )?hours|after hours|business hours|opening hours)/]),
    },
    {
        id: "sin-contradicciones",
        severity: "high",
        title: {
            es: "No contiene instrucciones que contradigan las reglas (confirmar aunque falle la herramienta, inventar, adivinar, ignorar errores)",
            en: "Contains no instructions that contradict the rules (confirm even if the tool fails, invent, guess, ignore errors)",
        },
        fix: {
            es: "Borra o invierte la frase marcada. Una sola línea como «di que quedó agendada aunque la herramienta falle» anula todas las reglas buenas del resto del prompt.",
            en: "Delete or reverse the flagged phrase. A single line like “say it is booked even if the tool fails” cancels every good rule elsewhere in the prompt.",
        },
        passes: (_p, ctx) => findContradictions(ctx.norm).length === 0,
        evidence: (_p, ctx) => findContradictions(ctx.norm),
    },
    {
        id: "longitud",
        severity: "low",
        title: {
            es: "Longitud razonable (más de ~3.500 palabras el modelo pierde el foco)",
            en: "Reasonable length (beyond ~3,500 words the model loses focus)",
        },
        fix: {
            es: "Mueve información larga (listas de médicos, tarifas, FAQ) a una base de conocimiento que se consulte con una herramienta.",
            en: "Move long reference data (staff lists, price tables, FAQ) to a knowledge base queried by a tool.",
        },
        passes: (_p, ctx) => ctx.words <= 3500,
    },
];
