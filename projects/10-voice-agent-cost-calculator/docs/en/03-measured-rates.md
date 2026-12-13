# Measuring the rates from real calls

[← Back to the project](../../README.md) · [Español](../es/03-tasas-medidas.md)

The four numbers a scenario guesses most often are **minutes per call, bookings the agent closes alone, transfers and ghost bookings**. With a call CSV you don't have to guess: the calculator measures them.

```bash
node scripts/calc.ts my-scenario.json en --calls my-calls.csv
npm run calc:calls         # with the project's examples
```

The CSV is the one [project 07](../../../07-voice-agent-call-metrics/README.md) uses (`examples/llamadas-demo.csv` is a fictional copy). Required columns: `call_id`, `duration_s`, `appointment_booked` (`yes`, `no`, `not_asked`), `booking_tool_status` (`ok`, `error`, `none`) and `transferred` (`yes`/`no`). Other columns are ignored.

## How each rate is measured

| Rate | A call counts when… |
|---|---|
| Minutes per call | Average `duration_s` over all calls, divided by 60 |
| Bookings the agent closes alone | `appointment_booked = yes`, `booking_tool_status = ok` and it was **not** transferred |
| Transferred calls | `transferred = yes` |
| Ghost bookings | `appointment_booked = yes` but the tool did **not** return `ok` |

All are divided by the number of valid calls. A transferred call where the person then booked does **not** count as an agent booking: that part is modeled by `transferBookingRate`, which is not measured and stays as in the scenario. That is why `bookingRate` + `transferRate` never goes above 1.

## What changes and what does not

Only the agent's four rates change. Monthly volume, prices, fixed cost, setup cost and the whole human-team block **stay**: the CSV knows nothing about them.

The report first shows a table with what the scenario said versus what was measured, then the calculation with the measured values.

## What happens with bad rows

A row with an empty or repeated `call_id`, an invalid duration or out-of-range values is **ignored** and counted in a warning; the rest is used. If columns are missing, the file is empty or no valid call is left, the program lists the reason with its line and exits with code 2.

## What not to trust

- **With few calls the rates move a lot.** Under 30 calls the report warns you; even with 150, one odd week shifts the result. Measure over a full month.
- **"Ghost booking" and "closes alone" come from what the evaluation and the tool recorded.** If your post-call evaluation marks wrongly, the rates come out wrong (project 07 flags those cases).
- **The CSV measures the past.** If you change the prompt or the transfer flow, measure again.
