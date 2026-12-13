# Scenario fields

[← Back to the project](../../README.md) · [Español](../es/02-escenario.md)

The scenario is a JSON file. The two examples in `examples/` use **fictional** data: replace it with yours.

| Field | What it is |
|---|---|
| `name`, `currency` | Name and currency label (`USD`, `COP`…). It does not convert currencies |
| `intervalMinutes` | Length of each slot in minutes. Must divide 60 (15, 30 or 60) |
| `callsPerDay` | Incoming calls on a typical day (> 0) |
| `openHour`, `closeHour` | Opening hour (0 to 23) and closing hour (1 to 24, later than opening) |
| `hourlyWeights` | Optional. Relative weight of each open hour; must have `closeHour − openHour` values. Without it, all hours weigh the same |
| `aht.talkSeconds`, `aht.holdSeconds`, `aht.wrapSeconds` | AHT in seconds: talk, hold with the customer on the line, and after-call work |
| `serviceLevel.target`, `serviceLevel.seconds` | Goal, for example `0.8` and `20` = 80% answered in 20 s. The percentage must be above 0 and below 1 |
| `maxOccupancy` | Occupancy cap for people on the line (> 0 and up to 1), for example `0.85` |
| `shrinkage` | Share of paid time not available (0 up to below 1), for example `0.3` |
| `hourlyCost` | Optional. Cost per hour of a person; without it no cost is calculated |
| `voiceAgent.share` | Optional. Share of calls a voice agent answers first |
| `voiceAgent.transferRate` | Of those, how many go to a person |
| `voiceAgent.transferAhtSeconds` | AHT of a transferred call (usually higher) |

If the scenario has errors, the program lists **all of them at once** (field and reason) and exits with code 2.

## Where to get the real numbers

- **Calls per day and per hour:** from the incoming-call report of your PBX or dialer, over several typical days (not an odd one).
- **AHT:** from the same report. Ask for the three parts separately; if you only have the total, put it in `talkSeconds` and leave the others at 0.
- **Service level:** it is your decision or your contract's. 80/20 is a widely used starting point, not a law.
- **Maximum occupancy and shrinkage:** from your attendance reports and break policy. A shrinkage of 0 is almost never real.
- **Voice agent data:** from [project 07](../../../07-voice-agent-call-metrics/README.md) over your calls, or from [project 10](../../../10-voice-agent-cost-calculator/README.md) if you already use them there.
