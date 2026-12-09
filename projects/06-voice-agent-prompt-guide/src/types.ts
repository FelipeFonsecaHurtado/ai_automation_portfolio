export type Severity = "high" | "medium" | "low";
export type Lang = "es" | "en";

export interface Rule {
  id: string;
  severity: Severity;
  /** Qué se revisa, en cada idioma. */
  title: Record<Lang, string>;
  /** Cómo arreglarlo, en cada idioma. */
  fix: Record<Lang, string>;
  /** true si el prompt cumple la regla. */
  passes: (prompt: string, ctx: PromptContext) => boolean;
  /** Fragmentos del prompt que causan el fallo (solo para reglas que buscan frases peligrosas). */
  evidence?: (prompt: string, ctx: PromptContext) => string[];
}

export interface PromptContext {
  /** Prompt en minúsculas y sin tildes, para buscar sin pelear con acentos. */
  norm: string;
  /** Líneas de título (# …) normalizadas. */
  headings: string[];
  words: number;
  /** Si el prompt menciona herramientas (llamar, consultar, webhook…). */
  usesTools: boolean;
  /** Si el prompt habla de transferir a una persona. */
  mentionsTransfer: boolean;
}

export interface Finding {
  id: string;
  severity: Severity;
  passed: boolean;
  title: string;
  fix: string;
  evidence: string[];
}

export interface Report {
  findings: Finding[];
  failed: Finding[];
  score: number;
  words: number;
}
