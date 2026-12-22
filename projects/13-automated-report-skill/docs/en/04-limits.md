# 4 · Limits and caution

[← Back to the project](../../README.md)

What this prototype does **not** do, said plainly.

## About the data

- **The data is made up.** A fictional online store, 30 days generated with a fixed seed. Nothing here comes from any client or any real operation.
- **It is not a production product.** It is a prototype to show the pattern: database → validate → calculate → write → verify.
- **The checks are heuristics.** "Less than half of usual", "at least 5 calls per hour" and "last 4 weeks" are reasonable thresholds, not truths. A different business will need to tune them (they are constants at the top of `src/report.ts`). They can raise false alarms and can let through a bad load that looks like a normal day.
- **"You do not have to check the data" has fine print:** the report checks what it knows how to check. An error that looks like normal data (for example, every call shifted by an hour) goes undetected.

## About the verifier

- **It only looks at numbers.** An invented cause with no figures ("sales fell because of the promotion") passes. The skill forbids it, but the verifier cannot check it.
- **An invented number that happens to match another one in the report also passes.** If the text says "21 complaints" and the report has 21 sales, it does not notice.
- **It does not understand whether the conclusion is good.** It checks figures, not judgment. Someone still has to read the summary.
- **Thousands separators** ("1.234" or "1,234") are read as decimals: with more than 999 calls a day, write numbers without a thousands separator.
- **It is strict on purpose:** if the AI adds two figures from the report and writes the correct total, it is still flagged. If that total is needed, the code should calculate it.

## About tokens

`npm run tokens` compares the text of the raw calls with that of the report and on the example database it gives about 56 times less. It is a **rough estimate** (characters divided by 4), not any model's real count, and it depends on how many rows your database has and how you would hand them to the AI. Use it as an order of magnitude, not as a figure to boast about.

## About the tooling

- **SQLite in Node is experimental.** Node 22's `node:sqlite` module prints an "experimental" warning, which the commands silence with `--disable-warning=ExperimentalWarning`. It may change in future versions.
- **Local dates with no time zone.** The report assumes the database stores local time and that "yesterday" is the previous day on the machine running it.
- **It sends nothing to anyone.** It generates the report and verifies the summary; sending it by email or chat is another step you add to the scheduled task.
