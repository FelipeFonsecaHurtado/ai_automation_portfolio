# 1 · How it works

[← Back to the project](../../README.md)

## The problem

Asking an AI "get me yesterday's report" every day is double work: every morning someone pastes data, waits, checks the figures are right and fixes the format. If the request repeats, what is missing is not a better prompt: it is an automation.

## The idea

Split the work according to who does it best:

| Who | What it does | Why |
|---|---|---|
| **The code** | Reads the database, validates the data is complete and calculates every figure | Does the same arithmetic every time and invents nothing |
| **The AI** | Writes a short summary from the already-calculated report | Good at writing and at pointing out what stands out |
| **The verifier** | Checks every number in the summary exists in the report | Catches the invented figure before it reaches anyone |
| **The scheduled task** | Runs it every morning | Nobody has to remember to ask |

## The flow

```mermaid
flowchart LR
    T[Scheduled task<br/>cron, n8n or other] --> R[report.ts<br/>read-only database]
    R --> V{Data<br/>reliable?}
    V -- no --> X[Exit code 1<br/>and warning: no report]
    V -- yes --> J[informe.json<br/>+ informe.md]
    J --> S[Skill: the AI writes<br/>the summary in a fixed format]
    S --> C[verify.ts<br/>is every figure in the report?]
    C -- fails --> S
    C -- passes --> E[Summary delivered]
```

## What it validates before calculating

Before giving a single figure, the report checks the database and says so in the "Data status" section:

| Warning | What it detects | Severity |
|---|---|---|
| `stale` | The database does not reach the requested day (the load did not run) | Error: no report |
| `no-data` | The day's calls are missing but later dates exist, or all its rows are invalid | Error: no report |
| `low-volume` | Less than half the calls of a comparable day | Warning: it calculates but flags it |
| `hour-gap` | Business hours with no calls when at least 5 per hour is usual | Warning |
| `invalid-rows` | Rows with an empty queue, unknown outcome, negative duration, transferred without going through the agent… | Warning: excluded, and it says how many |
| `no-baseline` | Fewer than 2 comparable days in the last 4 weeks | Warning: the comparison is unreliable |

If there is an error, the command exits with **code 1** and writes no figure. A scheduled task that fails loudly beats a pretty report built on half the data.

## Which figures it calculates

Calls, abandonment, average wait, average duration, calls handled by the agent alone, agent transfers to a person, sales closed and unresolved; all compared with **the average of the same weekday over the last 4 weeks** (a Friday is compared with Fridays, not with a Sunday), by queue and with the peak hour. All with one decimal, rounded once; differences are calculated from the already-rounded numbers, so anyone who subtracts what they see gets the same result.

## Why the format never changes

The report always has the same five sections, with good data, with warnings or with no data. The skill forces the AI to use the same summary format every time. Two runs look alike, and the reader knows where to look.
