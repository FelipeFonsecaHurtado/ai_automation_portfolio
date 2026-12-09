# Cases and lessons

Five typical situations when maintaining automations with voice agents. They are composites based on real cases, with details changed.

## 1. Bookings that always failed, but the agent said "confirmed"

**What was seen:** for weeks no booking of one session type reached the calendar.
**Cause:** the tool used GET, so the data traveled in the URL, while the workflow read it from the body. The calendar received an empty name, email and date.
**Fix:** switch to POST, add one response for success and one for failure, turn on synchronous mode and fix the guest's time zone.
**Lesson:** a silent error is found by cross-checking the calendar, not by reading what the agent said. The auditor now flags `get-con-cuerpo` (GET with body).

## 2. Recovering lost appointments when the platform keeps only 20 executions

**What was seen:** we needed to know whom to call, but the platform keeps only the last 20 executions per workflow.
**What was done:** cross-check the logs the workflows themselves write to a spreadsheet against the calendar export, normalizing phones, emails and time zones, and removing duplicates. The result was a prioritized list (same-day first).
**Lesson:** a failed execution is not always a lost appointment, and a successful one does not guarantee it exists. The calendar is the reliable source. That is where `reconcile` comes from.

## 3. A 403 that was not about permissions

**What was seen:** the workflow that identifies the caller failed with 403 "not authorized" when the number was not registered.
**Cause:** with an unknown number the search returned an empty list, the second step's URL had no ID, and the CRM answered 403 to that route.
**Fix:** a condition that checks whether the first result's ID exists and, if not, answers "new contact".
**Lesson:** in a "does not exist" condition, **an empty list counts as existing**; check the first item. And a 403 is not always a permissions problem.

## 4. An audit of dozens of workflows

**What was seen:** the incident panel showed failures across many workflows with no clear cause.
**What was done:** inventory the workflows through the platform API, classify each error (definition, connection or data), prioritize by impact on people and fix one tool at a time, verifying each published version.
**Typical findings:** an expired mail connection, a wrong time zone in the calendar, corporate emails generated with another line's domain, an empty date that made the CRM update fail, and an agent that converted UTC times badly while speaking.
**Lesson:** reviewing only the latest executions is not enough on busy workflows; filter by date.

## 5. An empty date that broke the CRM

**What was seen:** the CRM rejected the update with 400 because post-call analysis sometimes left the interview date empty, even though the appointment existed.
**Fix:** a step that takes the date from the variable and, if empty, looks for it in the call summary; converts it to the person's time zone; and a condition that avoids calling the CRM if there is no date anywhere.
**Lesson:** every optional field needs a plan B. And the agent should receive the local time already computed instead of converting from UTC while speaking: that is where it goes wrong most.
