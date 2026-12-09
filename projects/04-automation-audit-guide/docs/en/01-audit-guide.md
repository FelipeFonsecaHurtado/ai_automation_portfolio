# Automation workflow audit guide

Use it when you have several workflows in production and failures start appearing with no clear cause, or as a periodic review (for example, once a month).

## Principles

1. **The agent saying it worked proves nothing.** A voice agent can say "it's confirmed" while the tool failed. The reliable source is the destination system (the calendar, the CRM), not the message.
2. **Prioritize by the affected person, not by error count.** An error repeated 70 times that affects nobody matters less than one that leaves a person without an appointment.
3. **One change at a time, and verify the published version.** If you change five things together you won't know which one fixed or broke something.
4. **Do not hide errors.** "Continue on fail" turns a visible problem into a silent one.

## Step 1. Inventory

List every workflow: name, purpose, who uses it, which other systems it depends on (calendar, CRM, email, telephony) and when it was last touched. If the platform has an API, extract definitions and executions with code instead of opening them one by one.

Run the auditor on each exported definition:

```bash
node scripts/audit.ts workflow.json
```

## Step 2. Collect executions (and do not rely only on the latest ones)

Many platforms keep only a few executions per workflow (for example, the last 20). On a busy workflow that covers just a few minutes. Options:

- Filter by date and download each day instead of looking at "the latest".
- Make the workflows write their own log to a spreadsheet: who, what result, what time. That is what lets you rebuild what happened weeks later.
- For each failure note: workflow, node, time, error code and the call or event that triggered it.

## Step 3. Classify each error

| Type | Examples | Who fixes it |
|---|---|---|
| **Workflow definition** | GET instead of POST, a wrongly mapped field, a badly written condition, an empty date | You |
| **Connection** | An expired permission, a revoked key, a disconnected mailbox | You, with the service account |
| **Data** | Call analysis left a field empty, an unknown number, an unexpected format | You: the workflow must tolerate it |
| **Provider** | 500, 502, 503 or slowness from the other system | The provider. You retry and report |

To tell a provider error from your own, look at the time, code and duration of the execution. If the same endpoint fails for different workflows at the same time, it is probably the provider.

## Step 4. Prioritize

| Priority | Criterion |
|---|---|
| 1 | The end person is left without service or with a false promise (appointment not created, message not sent) |
| 2 | Incomplete or wrong data in the CRM |
| 3 | Failures that recover by themselves (retries) or only clutter the incident panel |

## Step 5. Recover what was lost

If people were affected, build the list of who to contact before fixing the workflow. `reconcile` cross-checks promised appointments against the calendar:

```bash
node scripts/reconcile.ts promised.csv calendar.csv America/Bogota
```

It returns three groups: confirmed, **to verify** (the person has an appointment but at a different time) and **to call** (nothing found), with today's first. For the cross-check to work, normalize phone numbers and emails and compare times as instants, not as text.

> A failed execution is not always a lost appointment (the agent may have retried successfully), and a successful one does not guarantee it exists. That is why you cross-check against the calendar.

## Step 6. Fix and verify

For each fix:

1. Change only one thing in the draft.
2. Test with a real case that had failed.
3. **Publish and review the published version again**, not just the draft.
4. Wait for a few real executions and confirm it no longer fails.
5. Write it in the change log.

## Step 7. Document

For each finding record: what happened, cause, fix applied (or why it was left on hold), who it affected and what remains. Use the [report template](03-report-template.md). Recording why something was **not** changed (for example, an isolated incident) stops someone from redoing it blindly later.

## When not to fix

- An isolated incident that does not repeat: note it and keep watching.
- A change that risks breaking something that works today for a small benefit.
- A provider error: report it with the endpoint, number of failures and time of each, without credentials.
