# Scenario fields

[← Back to the project](../../README.md) · [Español](../es/02-escenario.md)

A JSON file. Rates go from 0 to 1 (`0.25` = 25%). The values in [`examples/`](../../examples) are **fictional**: replace them with yours.

| Field | What it is |
|---|---|
| `name`, `currency` | Name and currency label (`USD`, `COP`…) |
| `monthlyCalls` | Calls per month (> 0) |
| `agent.avgCallMinutes` | Average minutes of a call with the agent (> 0) |
| `agent.platformPerMinute`, `agent.telephonyPerMinute` | Per-minute cost of the voice platform and of telephony |
| `agent.bookingRate` | Bookings the agent closes alone, **confirmed by the tool** |
| `agent.transferRate` | Calls handed to a person |
| `agent.humanMinutesPerTransfer` | Minutes a person spends on each transfer |
| `agent.transferBookingRate` | Of the transferred calls, the share the person ends up booking |
| `agent.ghostBookingRate` | Calls with a "ghost booking" |
| `agent.recontactMinutes` | Minutes a person spends fixing a ghost booking |
| `agent.fixedMonthly`, `agent.setupCost` | Fixed monthly cost and one-off setup cost |
| `human.hourlyCost` | A person's hourly cost, with benefits and tools |
| `human.occupancy` | Share of paid time actually on calls (> 0, ≤ 1) |
| `human.minutesPerCall` | Minutes per call handled by people only |
| `human.bookingRate` | Bookings a person closes per call |

`bookingRate` + `transferRate` cannot exceed 1: a call cannot both close the booking alone and be transferred.

If the scenario has errors the program lists **all of them at once** (field and reason) and exits with code 2.

## Getting the real numbers

- **Transfer rate, bookings and ghost bookings:** from [project 07](../../../07-voice-agent-call-metrics/README.md) over your calls. The calculator can measure them itself with `--calls`: see [measuring the rates from real calls](03-measured-rates.md).
- **Minutes per call:** from the voice platform (agent) and your telephony log (people).
- **Human cost and occupancy:** from payroll and your dialer reports. Do not use 100% occupancy: it is almost never real.
