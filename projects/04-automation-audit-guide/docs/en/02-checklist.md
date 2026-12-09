# Workflow review checklist

Tick each item when reviewing a workflow. Items the automatic auditor flags carry its rule name in parentheses.

## Input and output
- [ ] If the caller waits for the result, the webhook answers in the same call and every branch (success and failure) has its response (`webhook-sin-respuesta`).
- [ ] The response includes a clear success or error code, not just text.
- [ ] The workflow's total time, including retries, fits inside the caller's timeout.

## Calls to other systems
- [ ] The HTTP method is right: POST to send data; GETs carry no body (`get-con-cuerpo`).
- [ ] Data is sent where the other side reads it (body, parameters or headers).
- [ ] Retry only on 5xx errors, and only if repeating does not duplicate anything (`sin-reintento`).
- [ ] No node is on "continue on fail" without a documented reason (`continuar-ante-fallo`).
- [ ] Keys live in the credential manager, not written in the workflow (`credencial-en-el-flujo`).

## Data
- [ ] An empty list is not treated as "exists". Check the first item, not the list.
- [ ] Optional empty fields (for example, a date) do not break the next step: there is a condition or a fallback value.
- [ ] Dates travel as ISO 8601 with time zone and are compared as instants.
- [ ] Time zone conversions happen once, and the agent receives the local time already computed.
- [ ] Phone numbers and emails are normalized before lookup or comparison.

## Operations
- [ ] An error workflow notifies a person (`sin-flujo-de-errores`).
- [ ] Connections (mail, calendar) have a review date; expiring ones are reconnected before they lapse.
- [ ] The workflow writes its own log so you can rebuild what happened.
- [ ] There is a change log with date, reason and reference.
- [ ] The **published** version was verified, not just the draft.
