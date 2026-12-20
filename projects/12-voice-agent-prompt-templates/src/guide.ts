import type { Lang, Section, StructureResult } from "./types.ts";

/** Minúsculas y sin tildes, para comparar títulos sin pelear con acentos. */
export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

/**
 * Las 13 secciones indispensables de un prompt de agente de voz, en orden.
 * Las 8 primeras en lo que suelen traer los editores de las plataformas de voz (rol, tono, contexto,
 * pronunciaciones, herramientas, reglas, flujo, escalamiento); el resto salen de fallos vistos en llamadas.
 */
export const SECTIONS: Section[] = [
  {
    id: "rol",
    title: { es: "Rol y objetivo", en: "Role & Objective" },
    why: {
      es: "Sin un rol y un objetivo claros el agente improvisa: contesta de todo y no termina nada.",
      en: "Without a clear role and goal the agent improvises: it answers everything and finishes nothing.",
    },
    match: /^(rol y objetivo|role (&|and) objective)/,
  },
  {
    id: "criticas",
    title: { es: "Reglas críticas", en: "Critical Rules" },
    why: {
      es: "Lo que jamás debe fallar va arriba y aparte. Los modelos pesan más lo primero que leen.",
      en: "What must never fail goes first and apart. Models weigh the first thing they read the most.",
    },
    match: /^(reglas criticas|critical rules)/,
  },
  {
    id: "tono",
    title: { es: "Personalidad y tono", en: "Personality & Tone" },
    why: {
      es: "Por teléfono el tono es el producto: turnos cortos, una pregunta a la vez, sin narrar pasos internos.",
      en: "On the phone, tone is the product: short turns, one question at a time, no narrating internal steps.",
    },
    match: /^(personalidad y tono|personality (&|and) tone)/,
  },
  {
    id: "contexto",
    title: { es: "Contexto", en: "Context" },
    why: {
      es: "Datos del negocio (horario, dirección) y las variables que llegan en cada llamada, declaradas una por una.",
      en: "Business data (hours, address) and the variables that arrive on each call, declared one by one.",
    },
    match: /^(contexto|context)$/,
  },
  {
    id: "pronunciaciones",
    title: { es: "Pronunciaciones", en: "Pronunciations" },
    why: {
      es: "Teléfonos, correos, fechas, horas y precios se leen mal si no se dice cómo. Un número leído mal es una cita perdida.",
      en: "Phone numbers, emails, dates, times and prices are read badly unless you say how. A misread number is a lost appointment.",
    },
    match: /^(pronunciaciones|pronunciations)/,
  },
  {
    id: "herramientas",
    title: { es: "Herramientas", en: "Tools" },
    why: {
      es: "Lista cerrada de lo que el agente puede hacer, cuándo usar cada una y qué hacer si falla. Lo que no está listado no existe.",
      en: "A closed list of what the agent can do, when to use each one and what to do if it fails. What is not listed does not exist.",
    },
    match: /^(herramientas|tools)/,
  },
  {
    id: "restricciones",
    title: { es: "Restricciones y límites", en: "Restrictions & Limits" },
    why: {
      es: "Lo que el agente NO debe hacer ni prometer en tu negocio, qué información no revela y qué responde si le preguntan si es una IA.",
      en: "What the agent must NOT do or promise in your business, what information it does not reveal and what it says if asked whether it is an AI.",
    },
    match: /^(restricciones y limites|restrictions (&|and) limits)/,
  },
  {
    id: "audio",
    title: { es: "Audio poco claro e interrupciones", en: "Unclear Audio & Interruptions" },
    why: {
      es: "Por teléfono hay ruido, silencios y gente que interrumpe. Sin reglas, el agente adivina o se queda callado.",
      en: "Phone calls have noise, silences and interruptions. Without rules the agent guesses or goes silent.",
    },
    match: /^(audio poco claro|unclear audio)/,
  },
  {
    id: "reglas",
    title: { es: "Reglas", en: "Rules" },
    why: {
      es: "Las reglas generales de conducta que no son críticas, pero que hacen que la llamada salga bien.",
      en: "General conduct rules that are not critical but make the call go well.",
    },
    match: /^(reglas|rules)$/,
  },
  {
    id: "flujo",
    title: { es: "Flujo de la conversación", en: "Conversation Flow" },
    why: {
      es: "Los pasos en orden, cada uno con su condición de salida («sale cuando…»), incluido el saludo y el cierre.",
      en: "The steps in order, each with its exit condition (“exit when…”), including the greeting and the closing.",
    },
    match: /^(flujo de la conversacion|conversation flow)/,
  },
  {
    id: "situaciones",
    title: { es: "Situaciones frecuentes y objeciones", en: "Common Situations & Objections" },
    why: {
      es: "Las dudas y negativas que siempre llegan, con una respuesta ya pensada y un solo intento antes de cerrar con respeto.",
      en: "The doubts and refusals that always come, with a prepared answer and a single attempt before closing respectfully.",
    },
    match: /^(situaciones frecuentes|common situations)/,
  },
  {
    id: "escalamiento",
    title: { es: "Seguridad y escalamiento", en: "Safety & Escalation" },
    why: {
      es: "Cuándo y cómo pasar a una persona (dentro y fuera de horario) y qué hacer ante una urgencia. Nunca debe quedar como opcional.",
      en: "When and how to hand over to a person (inside and outside hours) and what to do in an emergency. It must never be optional.",
    },
    match: /^(seguridad y escalamiento|safety (&|and) escalation)/,
  },
  {
    id: "datos",
    title: { es: "Datos a guardar al final", en: "Data to Save After the Call" },
    why: {
      es: "Los campos que se llenan al terminar (resultado, motivo, siguiente paso). Sin ellos no se puede medir nada después.",
      en: "The fields filled in at the end (outcome, reason, next step). Without them nothing can be measured afterwards.",
    },
    match: /^(datos a guardar|data to save)/,
  },
];

export interface Heading {
  title: string;
  norm: string;
  line: number;
}

/** Títulos de nivel 2 (`## …`): son las secciones. Los de nivel 3 son pasos dentro de una sección. */
export function sectionHeadings(prompt: string): Heading[] {
  const out: Heading[] = [];
  prompt.split("\n").forEach((l, i) => {
    const m = /^##\s+(?!#)(.+?)\s*$/.exec(l);
    if (m) {
      const title = (m[1] as string).replace(/[*`✏️]/g, "").trim();
      out.push({ title, norm: normalize(title), line: i + 1 });
    }
  });
  return out;
}

/** Texto de una sección (desde su título hasta el siguiente `## `). */
export function sectionBody(prompt: string, id: string): string {
  const section = SECTIONS.find((s) => s.id === id);
  if (!section) throw new Error(`sección desconocida: ${id}`);
  const lines = prompt.split("\n");
  const start = sectionHeadings(prompt).find((h) => section.match.test(h.norm));
  if (!start) return "";
  const out: string[] = [];
  for (let i = start.line; i < lines.length; i++) {
    if (/^##\s+(?!#)/.test(lines[i] as string)) break;
    out.push(lines[i] as string);
  }
  return out.join("\n");
}

/** Comprueba que estén las 13 secciones y en el orden de la guía (puede haber secciones extra entre medias). */
export function checkStructure(prompt: string): StructureResult {
  const headings = sectionHeadings(prompt);
  const missing: Section[] = [];
  const outOfOrder: Section[] = [];
  let lastIndex = -1;
  let found = 0;
  for (const s of SECTIONS) {
    const idx = headings.findIndex((h) => s.match.test(h.norm));
    if (idx === -1) {
      missing.push(s);
      continue;
    }
    found++;
    if (idx < lastIndex) outOfOrder.push(s);
    else lastIndex = idx;
  }
  return { missing, outOfOrder, found };
}

export function formatStructure(r: StructureResult, lang: Lang = "es"): string {
  const t =
    lang === "es"
      ? { title: "Secciones indispensables", ok: "está", missing: "FALTA", order: "FUERA DE ORDEN", why: "Por qué", clean: "Están las 13 secciones, en orden." }
      : { title: "Indispensable sections", ok: "present", missing: "MISSING", order: "OUT OF ORDER", why: "Why", clean: "All 13 sections are present, in order." };
  const lines = [`${t.title}: ${r.found}/${SECTIONS.length}`];
  for (const s of SECTIONS) {
    const bad = r.missing.includes(s) ? t.missing : r.outOfOrder.includes(s) ? t.order : undefined;
    lines.push(`${bad ? "✗" : "✓"} ${bad ?? t.ok} · ${s.title[lang]}`);
    if (bad) lines.push(`    ${t.why}: ${s.why[lang]}`);
  }
  if (r.missing.length === 0 && r.outOfOrder.length === 0) lines.push("", t.clean);
  return lines.join("\n");
}
