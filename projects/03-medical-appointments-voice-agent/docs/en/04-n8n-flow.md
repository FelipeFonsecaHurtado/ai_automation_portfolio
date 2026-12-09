# n8n flow: `create_appointment` without writing a server

If you prefer a visual tool over your own server, [`n8n/create-appointment.workflow.json`](../../n8n/create-appointment.workflow.json) does the same as the code's `create_appointment` tool. It imports with one click.

> The code of the "Validar y corregir IDs" (validate and repair IDs) node is **not handwritten**: `npm run build` generates it from `src/idRepair.ts` and `src/prepareAppointment.ts`, the same files the tests cover. A test checks that the published JSON is up to date.

## How it works

```mermaid
flowchart LR
    W[Webhook<br/>POST + secret] --> D[Get doctors]
    D --> T[Get appointment types]
    T --> V[Validate and repair IDs<br/>Code node]
    V --> I{Valid IDs?}
    I -- yes --> P[Save appointment<br/>PUT by ID]
    I -- ambiguous or missing --> R2[Respond:<br/>transfer to a person]
    P -- ok --> R1[Respond: appointment created]
    P -- error --> R3[Respond:<br/>provider unavailable]
    D -- error --> R3
    T -- error --> R3
```

Every branch ends in a "Respond to Webhook" node, so the voice platform gets the answer in the same call. All responses use the same shape as the code's tools: `{ ok, code, data, corrections, transferToHuman }`.

## How to import it

1. In n8n: **Workflows → Import from File** and pick `create-appointment.workflow.json`.
2. Create two **Header Auth** credentials:
   - *Webhook secret*: the Webhook node uses it to reject calls without the secret. Pick a long random string.
   - *Provider API*: with your scheduling system's key.
3. In the three HTTP nodes, replace `https://CAMBIAR-AQUI.api-de-tu-proveedor.example/v1` with your provider's URL and select the credential.
4. If your API returns the catalogs inside a field (for example `data`), adjust the `CAMBIAR AQUÍ` (change here) block in the Code node.
5. In the workflow settings, configure an **error workflow** that notifies a person. It is not included because it depends on your account, and it is the only thing the [project 04](../../../04-automation-audit-guide) auditor flags in this flow.
6. Activate the workflow and register the production URL in your voice platform as the `create_appointment` tool.

## Differences from the code version

| | Code (`src/tools.ts`) | n8n flow |
|---|---|---|
| Retries | 5xx errors only | n8n retries **any** error (it cannot filter by code) |
| ID repair | `idRepair.ts` | The same code, inside the Code node |
| Idempotency | UUID generated once, `PUT` by ID | Same |
| Errors | `code` + `transferToHuman` | Each node's error output, no "continue on fail" |
| Tests | 48 tests | Tests of the JSON and of the node's code |

That is why n8n retries are used only on requests that can be repeated safely (the two lookups and the `PUT` by ID). Do not put them on a `POST` that creates something without its own ID: retrying an error that was actually applied would duplicate the record.

## What is not verified

I tested the JSON structure and ran the Code node's code with simulated data. **I did not import it into a real n8n instance** when generating it, so the first time check that the HTTP nodes and the Webhook have their credentials and that the "Responder: cita creada" (appointment created) expression shows the expected data. The Code node uses `crypto.randomUUID()` and, if your n8n version does not expose it, falls back to an alternate generator.

## If something fails

| Symptom | What to check |
|---|---|
| The webhook answers 403 | The *Header Auth* credential does not match the header your voice platform sends |
| `TIPO_CITA_NO_ENCONTRADO` always | The catalogs arrive in another shape (check the `CAMBIAR AQUÍ` block) |
| `PROVEEDOR_NO_DISPONIBLE` always | Provider URL or credential wrong: open the execution and look at the red node |
| The voice platform waits until timeout | Some path does not end in "Respond to Webhook" |
