---
name: daily-report
description: Writes the summary of the daily call report from the already-calculated report (informe.json). Use it when asked for the report, the summary or the analysis of yesterday. Do not calculate anything yourself: only write with the report's figures.
---

# Daily call report

This skill turns an already-calculated `informe.json` into a short summary, always in the same format. The code calculates the numbers, not you: your job is to write and to point out what deserves attention.

## When to use it

- Someone asks for "yesterday's report", "the day's summary" or "how did we do yesterday".
- A `informe.json` for the day exists, left by the scheduled task. If it does not, generate it (step 1).

## Steps

1. **Get the report.** If there is already an `informe.json` for the requested date, read it and do not query the database again. If not, run:
   `node --disable-warning=ExperimentalWarning scripts/report.ts <base.db> <date|yesterday> en --json > informe.json`
   (replace the database path with yours). If the command exits with code 1, the data is unreliable: go to step 2.
2. **Look at `dataStatus`.**
   - `unreliable`: write no figures and no conclusions. Reply only: "I cannot summarize {date}: {`issues` messages}", and say the data load needs to be checked.
   - `with-warnings`: write the summary, but start "Data status" with the warnings and say the figures may be incomplete.
   - `ok`: carry on.
3. **Write in the fixed format** (below). Same headings and same order every day, even when the day is dull.
4. **Verify.** Save the summary as `resumen.md` and run:
   `node --disable-warning=ExperimentalWarning scripts/verify.ts informe.json resumen.md en`
   If it says FAILED, fix the flagged figures using the report's and verify again. Do not hand in a summary that did not pass.

## Fixed format

```
**Headline:** one sentence with the day's main figure.

**What matters:**
- (at most 3 points)

**To watch:**
- (at most 2 points)

**Data status:** ok | with warnings | unreliable
```

## Rules

- **Use only figures that are in `informe.json`** and copy them as they are, with the same decimals. If you need a number the report does not have, say so ("the report does not include that"); do not calculate or estimate it.
- **Do not add, subtract or compute new percentages.** The report already carries the differences (`vsBaseline`).
- **Do not invent causes.** A hypothesis starts with "It could" and says the report does not allow stating it. Never explain a change with facts that are not in the report (promotions, outages, campaigns).
- **Usual** means the average of the same weekday over the last 4 weeks (`baseline`); say it that way, not just "the average".
- Write in English, plainly, and do not mention this skill.

## Example

With `examples/informe-2026-12-18.json`, a correct summary is `examples/resumen-bueno.en.md`; `examples/resumen-cifra-inventada.en.md` is one the verifier rejects.
