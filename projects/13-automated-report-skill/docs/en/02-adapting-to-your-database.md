# 2 · Adapting it to your database

[← Back to the project](../../README.md)

The example uses SQLite with a made-up `calls` table. To use the report with your data there is **one single place to change**: [`src/queries.ts`](../../src/queries.ts), the only file that knows the database.

## What your query must return

`ROWS_SQL` must return, for a date range, these columns with these names:

| Column | Type | Meaning |
|---|---|---|
| `id` | number | Call identifier |
| `started_at` | text `YYYY-MM-DD HH:MM:SS` | When it started, in local time |
| `queue` | text | `ventas` (sales) or `soporte` (support) |
| `handled_by` | text | `agente` if the agent answered first, `persona` if a person did |
| `transferred` | 0 or 1 | 1 if the agent passed it to a person |
| `outcome` | text | `resuelta`, `venta`, `sin-resolver` or `abandonada` |
| `duration_s` | integer ≥ 0 | Seconds of conversation (0 if abandoned) |
| `wait_s` | integer ≥ 0 | Seconds waited before it was answered |

There are always two parameters: the start date (included) and the end date (excluded), as `YYYY-MM-DD` text.

## Steps

1. Write your query in `ROWS_SQL`. If your columns are named differently, rename them with `AS` in the query itself: `SELECT call_id AS id, start_time AS started_at, …`.
2. If your values differ (for example `outcome` holds "closed" instead of `resuelta`), translate them in the query with `CASE WHEN …`. That way the rest of the code does not change.
3. Change `BOUNDS_SQL` if your table is not called `calls`.
4. If your engine is not SQLite (PostgreSQL, MySQL…), replace `fetchRaw` and `fetchBounds` in that same file so they use your client. They return rows as objects with those columns; nothing else changes.
5. Run `npm test` and `node scripts/report.ts your-database.db yesterday`. Rows that break the rules are not lost silently: they show up in the `invalid-rows` warning.

## Other queues, other outcomes

The queues (`ventas`, `soporte`) and outcomes live in [`src/rows.ts`](../../src/rows.ts). If you have others, add them there; the per-queue report builds itself from whatever it finds.

## Scheduling it

[`examples/crontab.txt`](../../examples/crontab.txt) has a cron example for weekdays at 6:30 a.m.; "yesterday" is worked out from the machine's date (local time), or with `--hoy YYYY-MM-DD` for testing. On Windows, Task Scheduler works, and in n8n a schedule node that runs the same command. What matters is the exit code: **1 means the data is unreliable** and the task should raise an alert.
