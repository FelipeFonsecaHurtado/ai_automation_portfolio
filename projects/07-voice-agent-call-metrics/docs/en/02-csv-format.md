# CSV format

[← Back to the project](../../README.md) · [Español](../es/02-formato-del-csv.md)

A CSV file with a header, one row per call. Column names are in English (they match the fields of most platforms).

| Column | Required | Values |
|---|---|---|
| `call_id` | yes | Text, unique. A repeated row is dropped. |
| `duration_s` | yes | Seconds (number ≥ 0). |
| `appointment_booked` | yes | `yes`, `no` or `not_asked` (booking never came up). |
| `booking_tool_status` | yes | `ok`, `error` or `none` (the tool was not called). |
| `transferred` | yes | `yes` or `no` (also `sí`, `true`, `1`). |
| `started_at` | no | ISO date and time, informational only. |
| `assistant` | no | Assistant name, for the breakdown. |
| `transfer_reason` | no | Short text with the reason. |
| `transfer_connected` | no | `yes` or `no`: whether someone answered on the other end. Empty if not applicable. |
| `tool_errors` | no | Number of tools that failed in the call (integer ≥ 0). |
| `repeated_agent_turns` | no | Times in a row the agent said almost the same sentence (integer ≥ 0). |

Rules:

- A row with an invalid value **does not stop the analysis**: it is skipped and the program says which line and why.
- If a required column is missing, the program says so and analyses nothing.
- Accepts double quotes, commas inside quotes, Windows line breaks and a BOM.
- Do not include phone numbers, names or emails of people: the metrics do not need them.

Minimal example:

```csv
call_id,duration_s,appointment_booked,booking_tool_status,transferred
a1,120,yes,ok,no
a2,95,yes,error,no
a3,40,no,none,yes
```

The data in [`examples/calls-demo.csv`](../../examples/calls-demo.csv) is **fictional**, generated with a fixed seed (`npm run demo-data`); it does not come from any real call.
