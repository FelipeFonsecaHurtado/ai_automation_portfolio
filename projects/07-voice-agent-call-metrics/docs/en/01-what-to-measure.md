# What to measure in a voice agent (and which single number not to trust)

[← Back to the project](../../README.md) · [Español](../es/01-que-medir.md)

A voice agent can "book" plenty of appointments on the dashboard and still leave people without one. The reason is almost always the same: **the number comes from what the agent said, not from what the tool did**. These are the project's metrics, with the question each one answers.

## The metrics

| Metric | How it is computed | What it tells you |
|---|---|---|
| **Bookings per the evaluation** | `appointment_booked = yes` / calls | What the post-call analysis reports. It is the "business" number, but it can lie. |
| **Bookings confirmed by the tool** | `yes` **and** `booking_tool_status = ok` / calls | The number you can trust. |
| **Ghost bookings** | `yes` but the tool did not say `ok` | The agent confirmed an appointment that does not exist. Each one is a person who will show up with no appointment. |
| **Unmarked bookings** | tool `ok` but the evaluation did not say `yes` | The evaluation under-reports; your real rate is higher. |
| **Transfers and reasons** | `transferred = yes`, grouped by `transfer_reason` | Which cases the agent cannot solve. The most repeated reasons are often a missing tool. |
| **Unanswered transfers** | transferred and `transfer_connected = no` | The person waited and nobody picked up: no business-hours rule or no plan B. |
| **Tool errors** | calls with `tool_errors > 0` | Your own failures or the provider's. Separate them before blaming the prompt. |
| **Loops** | `repeated_agent_turns >= 3` | The agent repeats itself without moving on. It needs an exit: transfer or close. |
| **Short calls** | duration under 15 s | Hung up before talking: long greeting or silence at the start. |

## The alerts and why those limits

The report ends with a "look at these first" list. The limits live in `DEFAULT_THRESHOLDS` and change in one line:

- **High:** any ghost booking and any unanswered transfer. These are people affected today; a single one is worth acting on.
- **Medium:** tool errors above 5%, loops above 3%, transfers above 35%. Trends that point to where to improve.
- **Low:** unmarked bookings and short calls above 20%.

The limits are a reasonable starting point, not a truth: tune them to your operation. The program exits with code 1 when there is a high alert, so it can run in a cron job or in CI.

## Where the data comes from

These fields usually exist in the platform's post-call evaluation and execution log. What matters is to **tie `appointment_booked` to the tool result** when designing the evaluation (the "truth tied to the tool" rule, see [project 06](../../../06-voice-agent-prompt-guide/README.md)); otherwise ghost bookings cannot be detected.

## What it does not do

- It does not read a platform through its API: it works on a CSV you export. No credentials needed and no customer data in the repo.
- It does not judge conversation quality; it measures outcomes. Test calls and transcript reviews are for that.
- With few calls (under about 50) percentages swing a lot; look at the counts.
