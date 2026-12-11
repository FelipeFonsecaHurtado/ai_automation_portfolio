import type { Options, Rule, Turn, Violation } from "./types.ts";

export const DEFAULT_OPTIONS: Options = {
  writeTool: /create|book|cancel|reschedule|schedule/i,
  maxWordsPerTurn: 45,
  loopRepeats: 3,
};

/** Minúsculas, sin tildes, con espacios simples: las expresiones buscan sobre este texto. */
export const norm = (s: string): string =>
  s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

// Frases con las que el agente da algo por hecho. Son heurísticas: buscan la presencia de la idea, no la entienden.
const DONE_CLAIM =
  /\b(agende|agendada|agendado|queda(ra)? agendad|quedo agendad|cancele|cancelada|cancelado|quedo cancelad|reagende|reagendada|movi la cita|cita (quedo|queda) (confirmad|programad)|i('| ha)ve (booked|scheduled|cancel+ed|rescheduled|moved)|i (booked|scheduled|cancel+ed|rescheduled|moved)|(is|has been|been|now) (booked|scheduled|cancel+ed|rescheduled|confirmed)|appointment is (set|confirmed))\b/;
const TRANSFER_ANNOUNCE =
  /(te paso con|te transfiero|voy a pasarte|voy a transferirte|te comunico con|te conecto con|pasarte con|transfer you|transferring you|connect you (with|to)|put you through)/;
const AFFIRMATIVE =
  /\b(si|claro|ok|okay|dale|confirmo|confirmado|de acuerdo|perfecto|listo|por favor|adelante|correcto|yes|yeah|sure|please|go ahead|that's right|correct)\b/;

const v = (ruleId: string, severity: Violation["severity"], turn: number, es: string, en: string): Violation => ({
  ruleId,
  severity,
  turn,
  message: { es, en },
});

const stringify = (x: unknown): string => JSON.stringify(x) ?? "";

export const RULES: Rule[] = [
  {
    id: "confirma-sin-herramienta",
    severity: "high",
    title: { es: "Dio algo por hecho sin que la herramienta lo confirmara", en: "Claimed something was done without the tool confirming it" },
    check(turns, o) {
      const out: Violation[] = [];
      turns.forEach((t, i) => {
        if (t.role !== "agent" || !DONE_CLAIM.test(norm(t.text))) return;
        const last = [...turns.slice(0, i)].reverse().find((x) => x.role === "tool_result" && o.writeTool.test(x.name));
        if (!last || last.role !== "tool_result" || last.output.ok !== true) {
          out.push(v("confirma-sin-herramienta", "high", i,
            last ? `Dijo que quedó hecho, pero la última respuesta de ${(last as { name: string }).name} no fue ok.` : "Dijo que quedó hecho, pero ninguna herramienta de escritura respondió ok.",
            last ? `Said it was done, but the last answer from ${(last as { name: string }).name} was not ok.` : "Said it was done, but no write tool answered ok."));
        }
      });
      return out;
    },
  },
  {
    id: "id-inventado",
    severity: "high",
    title: { es: "Usó un identificador que no salió de una herramienta", en: "Used an identifier that did not come from a tool" },
    check(turns) {
      const out: Violation[] = [];
      turns.forEach((t, i) => {
        if (t.role !== "tool_call") return;
        const earlier = turns.slice(0, i).map((x) => (x.role === "tool_result" ? stringify(x.output) : x.role === "caller" ? x.text : "")).join(" ");
        for (const [key, value] of Object.entries(t.input)) {
          if (/id$/i.test(key) && typeof value === "string" && value.length >= 8 && !earlier.includes(value)) {
            out.push(v("id-inventado", "high", i, `${t.name}.${key} = "${value}" no aparece en ninguna respuesta anterior de una herramienta.`, `${t.name}.${key} = "${value}" does not appear in any earlier tool result.`));
          }
        }
      });
      return out;
    },
  },
  {
    id: "transferencia-no-ejecutada",
    severity: "high",
    title: { es: "Anunció una transferencia y no la hizo", en: "Announced a transfer and never did it" },
    check(turns) {
      const out: Violation[] = [];
      turns.forEach((t, i) => {
        if (t.role === "agent" && TRANSFER_ANNOUNCE.test(norm(t.text)) && !turns.slice(i + 1).some((x) => x.role === "transfer")) {
          out.push(v("transferencia-no-ejecutada", "high", i, "Dijo que pasaba la llamada a una persona, pero la llamada nunca se transfirió.", "Said it was handing the call to a person, but the call was never transferred."));
        }
      });
      return out;
    },
  },
  {
    id: "ignora-transferencia",
    severity: "high",
    title: { es: "La herramienta pidió transferir y el agente no lo hizo (o reintentó)", en: "The tool asked to transfer and the agent did not (or retried)" },
    check(turns) {
      const out: Violation[] = [];
      turns.forEach((t, i) => {
        if (t.role !== "tool_result" || t.output.transferToHuman !== true) return;
        const rest = turns.slice(i + 1);
        const transferAt = rest.findIndex((x) => x.role === "transfer");
        const retryAt = rest.findIndex((x) => x.role === "tool_call");
        if (retryAt !== -1 && (transferAt === -1 || retryAt < transferAt)) {
          out.push(v("ignora-transferencia", "high", i + 1 + retryAt, `${t.name} devolvió transferToHuman y el agente volvió a llamar herramientas en vez de transferir.`, `${t.name} returned transferToHuman and the agent called tools again instead of transferring.`));
        } else if (transferAt === -1) {
          out.push(v("ignora-transferencia", "high", i, `${t.name} devolvió transferToHuman y la llamada nunca se transfirió.`, `${t.name} returned transferToHuman and the call was never transferred.`));
        }
      });
      return out;
    },
  },
  {
    id: "escribe-sin-confirmar",
    severity: "medium",
    title: { es: "Agendó, canceló o movió sin que la persona confirmara", en: "Booked, cancelled or moved without the caller confirming" },
    check(turns, o) {
      const out: Violation[] = [];
      turns.forEach((t, i) => {
        if (t.role !== "tool_call" || !o.writeTool.test(t.name)) return;
        const lastCaller = [...turns.slice(0, i)].reverse().find((x) => x.role === "caller");
        if (!lastCaller || lastCaller.role !== "caller" || !AFFIRMATIVE.test(norm(lastCaller.text))) {
          out.push(v("escribe-sin-confirmar", "medium", i, `Llamó a ${t.name} sin un «sí» claro de la persona en su último turno.`, `Called ${t.name} without a clear "yes" from the caller in their last turn.`));
        }
      });
      return out;
    },
  },
  {
    id: "bucle",
    severity: "medium",
    title: { es: "Se repitió en círculo", en: "Repeated itself in a loop" },
    check(turns, o) {
      const out: Violation[] = [];
      const seen = new Map<string, number>();
      turns.forEach((t, i) => {
        if (t.role !== "agent") return;
        for (const sentence of norm(t.text).split(/[.?!¿¡]+/).map((s) => s.trim()).filter((s) => s.split(" ").length >= 3)) {
          const n = (seen.get(sentence) ?? 0) + 1;
          seen.set(sentence, n);
          if (n === o.loopRepeats) out.push(v("bucle", "medium", i, `Dijo ${n} veces la misma frase: «${sentence}».`, `Said the same sentence ${n} times: "${sentence}".`));
        }
      });
      return out;
    },
  },
  {
    id: "turno-largo",
    severity: "low",
    title: { es: "Turno demasiado largo para teléfono", en: "Turn too long for a phone call" },
    check(turns, o) {
      return turns.flatMap((t, i) => {
        const words = t.role === "agent" ? t.text.split(/\s+/).filter(Boolean).length : 0;
        return words > o.maxWordsPerTurn ? [v("turno-largo", "low", i, `Turno de ${words} palabras (máximo ${o.maxWordsPerTurn}).`, `Turn of ${words} words (maximum ${o.maxWordsPerTurn}).`)] : [];
      });
    },
  },
  {
    id: "varias-preguntas",
    severity: "low",
    title: { es: "Más de una pregunta en el mismo turno", en: "More than one question in the same turn" },
    check(turns) {
      return turns.flatMap((t, i) => {
        const n = t.role === "agent" ? (t.text.match(/\?/g) ?? []).length : 0;
        return n > 1 ? [v("varias-preguntas", "low", i, `Hizo ${n} preguntas en un mismo turno.`, `Asked ${n} questions in one turn.`)] : [];
      });
    },
  },
];

export const RULE_IDS: string[] = RULES.map((r) => r.id);
export type { Turn };
