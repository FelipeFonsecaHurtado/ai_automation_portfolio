# 3 · The skill

[← Back to the project](../../README.md)

A skill is a folder with a `SKILL.md` file: a header with a name and description, and below it the instructions the AI follows when asked for that task. There is one in Spanish ([`skill/reporte-diario`](../../skill/reporte-diario/SKILL.md)) and one in English ([`skill/daily-report`](../../skill/daily-report/SKILL.md)).

## What it asks of the AI

1. **Read the already-calculated report**, without querying the database again.
2. **Look at the data status first.** If it is unreliable, reply only "I cannot summarize" with the reasons, with no figures or conclusions. If there are warnings, put them first.
3. **Write in a fixed format:** headline, up to 3 important points, up to 2 things to watch and the data status.
4. **Verify** with `scripts/verify.ts` and fix until it passes.

## The rules that matter most

- Only figures that are in the report, copied as they are. No adding, subtracting or new percentages: the code already calculated that.
- No invented causes. A hypothesis starts with "It could" and says the report does not allow stating it.
- "Usual" always means the average of that weekday over the last 4 weeks.

## Why the verifier is needed

An instruction in a prompt is not a guarantee. The AI may ignore it one day in a hundred. `scripts/verify.ts` takes the summary, pulls out every number (except dates, times and list numbers) and checks each one is in the report, at the rounding the text used. If not, the command exits with code 1 and says the line.

```
FAILED: 2 of 15 figures in examples/resumen-cifra-inventada.en.md are not in the report:
  line 4: «31.5»  →  - Abandonment rose 2.4 pp above usual and the average wait was 31.5 s versus 9.4 s.
  line 5: «12»  →  - Sales closed were 21; the usual figure is 26.8, 12% fewer.
```

## How to use it

- **In Claude (or another tool that accepts skills):** copy the `skill/daily-report` folder to where your tool looks for skills and adjust the command paths in `SKILL.md` to where you keep the project.
- **Without skills:** the content of `SKILL.md` works just as well as system instructions or as the prompt of a step in an automation.

## How to adapt it

Change the fixed format and the point limits in `SKILL.md`; the verifier does not depend on the format, only on the numbers. If you add new figures to the report (in `src/metrics.ts`), the skill can use them without touching the verifier: any number present in the JSON becomes allowed.
