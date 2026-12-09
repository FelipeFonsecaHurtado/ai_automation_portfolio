# Tool change log (template)

When something breaks weeks later, the first question is what changed and when. Keep this log in a shared spreadsheet, one row per change. The rows below are examples and fictional.

## Columns

| Date and time | Tool | What changed | Reason | Reference | Status |
|---|---|---|---|---|---|
| 2026-12-01 09:15 | `create_appointment` | Appointment type repair by ID start and end | Three calls transferred because of mixed-up IDs | Example calls A, B, C | Published |
| 2026-12-02 16:40 | `check_availability` | Retry only on 5xx | The doctor catalog failed 3 times in one day because of a provider error | Provider report #1 | Published |
| 2026-12-03 11:05 | `create_patient` | Treat 409 as "already exists" | A new patient got an error even though they were created | Example call D | On hold: isolated incident |

Suggested statuses: **Draft**, **Published**, **On hold** (with the reason), **Reverted**.

## How to use it

1. **Before publishing**, review the draft and add the row with status Draft.
2. **After publishing**, review the published version (not just the draft) and update the status.
3. **Every week**, review failed runs and calls that ended in a transfer, tool by tool. Write each paused item down with its reason so it does not get lost.
4. **Store the reference** of the call or run, not patient data.

> Never paste patient names, ID numbers or phone numbers into this log.
