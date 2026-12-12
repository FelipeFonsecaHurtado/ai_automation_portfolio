# The cost model, step by step

[← Back to the project](../../README.md) · [Español](../es/01-el-modelo.md)

The question is not "how much does the agent cost?" but **"how much does it cost to handle a call with an agent versus with people only, counting what the agent does not solve?"**. An agent that is cheap per minute can end up expensive if it transfers too much.

## Cost of a person's minute

```
minute cost = hourly cost / 60 / occupancy
```

A person is paid for the full hour, but only part of it is really on calls (the rest: waiting, breaks, training). With a 4.50 hourly cost and 55% occupancy, a productive minute costs 0.136, not 0.075. It is the most underestimated number.

## People only

```
cost = calls × minutes per call × human minute cost
```

## With a voice agent

```
cost = platform and telephony   calls × agent minutes × (platform + telephony per minute)
     + people on transfers      calls × transfer rate × minutes per transfer × human minute cost
     + ghost bookings           calls × ghost booking rate × recontact minutes × human minute cost
     + monthly fixed cost
```

- **Transfers:** the call is paid twice: the agent's time and the person's. It is the biggest lever, which is why there is a sensitivity table.
- **Ghost bookings:** when the agent says "booked" and the tool did not confirm it (see [project 07](../../../07-voice-agent-call-metrics/README.md)), someone has to call back. A real cost that is almost never counted.
- **Bookings:** the ones the agent closes alone, plus the ones a person closes after a transfer.

## What it computes

| Result | How it is obtained |
|---|---|
| Monthly savings | people-only cost − agent cost |
| Cost per booking | monthly cost / monthly bookings |
| Break-even | fixed cost / (people-only cost per call − agent variable cost per call). "None" if every call already costs more with an agent |
| Payback | setup cost / monthly savings |
| Maximum transfer rate | the rate at which savings reach zero at your volume |
| Sensitivity | savings at transfer rates from 10% to 60% |

## How to read it (and what not to believe)

- **The result is only as good as the assumptions.** The numbers in the examples are **made up**: replace them with your measured ones ([project 07](../../../07-voice-agent-call-metrics/README.md) gives the transfer rate, bookings and ghost bookings from real calls).
- **The model is linear:** it assumes cost per call does not change with volume. It does not model peaks, shifts or step-wise hiring.
- **It does not count what is not measured:** satisfaction, bookings not lost by answering 24 hours a day, or the cost of being wrong. An agent may not save money and still be worth it for coverage; the program only answers the money part.
- **It does not convert currencies:** the currency is just a label.
- **Two numbers to watch before deciding:** the transfer rate and human occupancy. If either is wrong, the conclusion changes.
