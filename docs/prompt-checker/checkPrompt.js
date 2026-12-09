// Archivo generado por scripts/build-web.mjs a partir de src/. No editar a mano.
import { RULES } from "./rules.js";
/** Minúsculas y sin tildes, para que «herramienta»/«Herramienta» y «transfería»/«transferia» coincidan. */
export function normalize(text) {
    return text
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase();
}
export function buildContext(prompt) {
    const norm = normalize(prompt);
    const headings = prompt
        .split("\n")
        .filter((l) => /^\s{0,3}#{1,6}\s/.test(l) || /^\s*\*\*[^*]+\*\*\s*$/.test(l))
        .map((l) => normalize(l.replace(/[#*]/g, "")).trim());
    return {
        norm,
        headings,
        words: prompt.split(/\s+/).filter(Boolean).length,
        usesTools: /(herramienta|tool|webhook|\w+_r\b|\w+_\w+\(\))/.test(norm),
        mentionsTransfer: /(transfer|transfier|transferir|escalamiento|escalation|escalate)/.test(norm),
    };
}
const WEIGHT = { high: 3, medium: 2, low: 1 };
export function checkPrompt(prompt, lang = "es") {
    const ctx = buildContext(prompt);
    const findings = RULES.map((rule) => {
        const passed = rule.passes(prompt, ctx);
        return {
            id: rule.id,
            severity: rule.severity,
            passed,
            title: rule.title[lang],
            fix: rule.fix[lang],
            evidence: passed ? [] : (rule.evidence?.(prompt, ctx) ?? []),
        };
    });
    const total = findings.reduce((s, f) => s + WEIGHT[f.severity], 0);
    const lost = findings.filter((f) => !f.passed).reduce((s, f) => s + WEIGHT[f.severity], 0);
    return {
        findings,
        failed: findings.filter((f) => !f.passed),
        score: Math.round(((total - lost) / total) * 100),
        words: ctx.words,
    };
}
export function formatReport(report, lang = "es") {
    const t = lang === "es"
        ? { ok: "cumple", missing: "FALTA", words: "palabras", score: "Puntaje", fix: "Cómo arreglarlo", found: "Encontré", clean: "Sin pendientes." }
        : { ok: "ok", missing: "MISSING", words: "words", score: "Score", fix: "How to fix", found: "Found", clean: "Nothing pending." };
    const order = ["high", "medium", "low"];
    const lines = [`${t.score}: ${report.score}/100 · ${report.words} ${t.words}`, ""];
    for (const sev of order) {
        for (const f of report.findings.filter((x) => x.severity === sev)) {
            lines.push(`${f.passed ? "✓" : "✗"} [${sev.toUpperCase()}] ${f.passed ? t.ok : t.missing} · ${f.title}`);
            for (const e of f.evidence)
                lines.push(`    ${t.found}: «${e.trim()}»`);
            if (!f.passed)
                lines.push(`    ${t.fix}: ${f.fix}`);
        }
    }
    if (report.failed.length === 0)
        lines.push("", t.clean);
    return lines.join("\n");
}
/** Hay algo grave sin resolver: el script termina con código 1 (útil en CI). */
export function hasHighSeverityFailures(report) {
    return report.failed.some((f) => f.severity === "high");
}
