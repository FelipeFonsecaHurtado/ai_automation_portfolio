# Guide: from the template to your appointment agent

Estimated time: 1 to 2 hours with a scheduling system that has a REST API.

## What you need

1. A voice-agent platform that supports **mid-call tools** with a synchronous webhook.
2. A medical scheduling provider with a **REST API** and an API key.
3. Somewhere to run a Node 22 server (Railway, Render, a VPS or a container).

## Step 1. Try the template untouched

```bash
npm install && npm test && npm run demo
```

If the 63 tests pass, your environment is fine. The demo runs against a simulated scheduling API.

## Step 2. Connect your scheduling provider

Open `src/httpProvider.ts` and review every method marked `CAMBIAR AQUÍ` (change here):

| Method | What to change |
|---|---|
| `listDoctors`, `listAppointmentTypes` | Catalog path and field names |
| `getAvailability` | Path and date format; must return a list of ISO time slots |
| `findPatient`, `createPatient` | Lookup by ID number; the 404 "not found" case is already handled |
| `upsertAppointment` | Must update instead of duplicating when the same ID arrives. If your API only has `POST`, see "Idempotency" below. It is also what **reschedules** (same ID, new time) |
| `cancelAppointment` | Cancel with `DELETE` or a status change. If the appointment no longer exists it must surface as `ProviderError(404)`: the tool treats it as "already cancelled" |

**Golden rule:** every HTTP error must come out as `ProviderError(status)`. What gets retried depends on that code.

## Step 3. Environment variables

```bash
cp .env.example .env
```

Change `WEBHOOK_SECRET` to a long random string (the server refuses to start with the example value or fewer than 16 characters), set `PROVIDER=http` and fill in `PROVIDER_BASE_URL` and `PROVIDER_API_KEY`. In production, set these in your hosting panel, not in a file.

## Step 4. Deploy and test

```bash
npm start
curl localhost:8080/health
```

Test each tool with `curl` before connecting the agent. Start with `get_clinic_context`.

## Step 5. Register the tools in your voice platform

Use `tools/tool-definitions.json` as a guide: base URL, the `x-webhook-secret` header, and each tool's name, description and parameters. Set the **timeout to 30 seconds** or whatever your platform allows, with a synchronous response.

## Step 6. Paste the prompt

Use [the prompt template](01-agent-prompt.md). Make test calls with hard cases: two doctors with similar names, a new patient, a slot already taken, and a call with the provider switched off.

## Errors you will see and what they mean

| `code` | What happened | What to do |
|---|---|---|
| `PROVEEDOR_403` | The provider rejected the request | Usually a wrongly copied ID that could not be repaired. Check `corrections` in the log |
| `PROVEEDOR_422` | Invalid data for the provider | Check the date format or required fields |
| `PROVEEDOR_NO_DISPONIBLE` | 5xx after retries | Provider outage. The agent transfers. Note the time so you can report it |
| `DOCTOR_AMBIGUO` | The name matches several doctors | The agent asks which one |
| `TIPO_CITA_AMBIGUO` | The ID points to two different types | The agent transfers: it never guesses |
| `FALTAN_DATOS` | The model left out a required field | Check the tool description in your platform |
| `CITA_NO_ENCONTRADA` | The ID matches no appointment **of that patient** | The agent reads `data.appointments` and asks which one. Another person's appointment is never touched |
| `CITA_AMBIGUA` | The ID resembles more than one of the patient's appointments | The agent asks which one: no guessing |
| `CITA_PASADA` | The appointment already passed | The agent says so and offers to book a new one |
| `HORARIO_NO_DISPONIBLE` | The new time is taken | The current appointment **was not moved**; the agent offers one of `data.alternatives` |
| `FECHA_PASADA` | The new time is in the past | The agent asks for another date |

## Design decisions worth keeping

- **Do not hide errors.** Leaving a flow on "continue on failure" hides the problem and leaves the agent without data. Return a clear `code` and transfer instead.
- **Separate your own errors from the provider's.** With the run log (input, output and timings) you can tell whose fault it is and report it with the endpoint, number of failures and time of each.
- **Do not change a flow because of an isolated incident.** First confirm it repeats. Write the decision in the [change log](03-change-log.md).
- **Retries count inside the timeout.** With 3 attempts and waits of 0.4 s and 0.8 s, plus each request's time, a slow tool can get close to the 30 s limit. If your provider is slow, lower `attempts` or raise the timeout.
- **Watch out for platform queues.** Sometimes a run waits in a queue and starts long after it was called: the agent gives up on the first one, retries, and the first one ends up creating the patient. That is why a 409 on patient creation is treated as "already exists".

## Idempotency: if your API has no `PUT` by ID

Booking is safe to retry only if repeating it does not duplicate the appointment. Options:

1. **An ID you generate.** The tool creates the UUID once and sends it on every attempt (what this template does). Works if the API updates when it receives an existing ID.
2. **Idempotency key.** If your provider accepts an `Idempotency-Key` header, send it with the appointment ID.
3. **Check before retrying.** If neither exists, before retrying a 5xx call `findAppointments` and check whether the appointment was already saved.
