# Design guide: interviews scheduled with a voice agent

Covers both moments of the process: **booking** the interview and **calling** the candidate at the time of their appointment.

## Part 1. Booking with the calendar's real answer

### The failure to avoid

The agent offers a time slot, the tool calls the booking flow **without waiting for its result**, gets an empty response and tells the candidate "done, it's booked". But the calendar rejected the booking. The candidate waits for an interview that does not exist.

Typical causes that combine:

- The tool is not synchronous: it does not wait for the flow's response.
- Retries on a 400 error last minutes. A 400 is not fixed by repeating it.
- The agent books a slot that was not in the availability (it made it up or copied it wrong).
- The fallback path had hardcoded test data.

### How `bookInterview` solves it

1. **Validates the slot.** It must be exactly one the availability lookup returned (instants are compared, not text). If not, it answers `HORARIO_NO_OFRECIDO` without calling the calendar.
2. **Tries the primary account** and, if it answers 429 (API limit), 5xx or does not answer, **the backup account**.
3. **Stops immediately on a 4xx** (except 429): retrying or switching accounts does not fix rejected data, and only keeps the candidate waiting.
4. **Respects a maximum time.** The agent waits a limit per tool (for example 15 seconds). The function uses 12 and aborts whatever is left hanging.
5. **Answers with a message for the model**, not just a code:

| Code | When | What it tells the agent |
|---|---|---|
| `RESERVADA` | The calendar answered 2xx | It can confirm and say goodbye |
| `HORARIO_NO_OFRECIDO` | The slot is not in the availability | Do NOT confirm; use exactly one of the returned slots |
| `HORARIO_OCUPADO` | 409 | Do NOT confirm; apologize and offer another |
| `DATOS_RECHAZADOS` | Any other 4xx | Do NOT confirm; check name and email and retry once |
| `ERROR_TECNICO` | All accounts failed | Do NOT confirm; a team member will contact them |

Each response also includes `attempts` (account and code of each try) for the log; it is not said to the candidate.

### Where each piece goes in your platform

- **Synchronous tool.** In the voice platform, turn on waiting for the webhook response and set the maximum time.
- **Description of the slot parameter.** It is the first defense: tell the model it must use *exactly* a slot returned by the availability lookup (text in [Prompts and messages](02-prompts-and-messages.md)).
- **Error branch in the flow.** If you implement this in a no-code flow instead of code, every result (success and each kind of failure) must end in a response with its message.

## Part 2. Calling the candidate exactly at their appointment time

### Why a campaign dialer does not work

A dialer walks a contact list: it knows nothing about appointments or time zones. If the calendar is in Colombian time and candidates are in Los Angeles time, "3 pm" means two different instants.

### The flow

1. **Read the agenda.** `parseIcs` reads the `.ics` exported from the calendar and extracts, per appointment, id, time, status, name, email and phone.
2. **Plan.** `planCalls` converts each time to the exact UTC instant (respecting the event's zone and daylight saving), also writes that time in the candidate's zone, and **skips with a reason** whatever cannot be called:

| Reason | Meaning |
|---|---|
| `cancelada` | The appointment is cancelled |
| `sin-telefono` / `telefono-invalido` | No phone, or it cannot be put in international format |
| `sin-hora` | All-day event or unreadable date |
| `ya-paso` | The time already passed (a few minutes of grace) |
| `recurrente` | Recurring events are not expanded: create appointments one by one |
| `duplicada` | The same appointment appears twice; the highest `SEQUENCE` wins |
| `sin-id` | The event has no UID, so it could not be cancelled later |

3. **Wait and call.** Each call is sent to a flow that waits until `callAtUtc` and then places the call with the voice assistant and the candidate's variables (name and the local time, `callAtLocal`). Use your automation platform's "wait until a date" or your own scheduler.

### Cancellations and time changes

An appointment can be cancelled or moved after the call was scheduled. To avoid calling someone who no longer has an appointment:

1. Store the plan you already sent (each appointment's id works as the call's identifier).
2. Every time you read the agenda, compute the new plan and compare: `diffPlans(previousPlan, newPlan)` returns `create` (new appointments), `move` (time or phone changed: cancel the old call and create the new one) and `cancel` (the appointment was cancelled or disappeared).
3. Apply each group in your platform: cancel the waiting executions and schedule the new ones.

### What this prototype does not cover

- **Transfer to the recruiter** if the candidate asks: it depends on your voice platform. The sample prompt describes when to do it.
- **Recurring events**: skipped on purpose (see the table).
- **Retry if the candidate does not answer**: define a policy (for example, a second attempt after 10 minutes and a text message).
- **Scheduler**: the prototype computes the plan; your automation or voice platform does the waiting and calling.

## Before going to production

- [ ] The booking tool is synchronous and its maximum time fits within the agent's.
- [ ] The slot parameter says to use exactly one from the availability.
- [ ] There is a backup account and it was tested by forcing a 429.
- [ ] A 400 was tested and the agent was confirmed NOT to confirm.
- [ ] Calendar and candidates are in different time zones in your tests, and the time spoken on the call is the candidate's.
- [ ] A cancelled and a moved appointment were tested: the old call does not go out.
- [ ] A candidate without a phone does not break the flow.
- [ ] There is a log of every scheduled call and every booking attempt.
