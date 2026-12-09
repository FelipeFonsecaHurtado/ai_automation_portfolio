# Audit report template

Copy this template, fill it in and keep it next to the change log. Examples are fictional.

## Summary

- **Audit date:** YYYY-MM-DD
- **Scope:** how many workflows were reviewed and which
- **Execution period reviewed:** from ___ to ___
- **Result in one sentence:** for example, "5 fixes published and verified; 2 left on hold"

## Findings

| # | Workflow / tool | What was happening | Cause | Type | People affected | Priority | Fix | Status |
|---|---|---|---|---|---|---|---|---|
| 1 | Book interview | Bookings arrived with no name or date, and the agent said they were confirmed | The tool sent GET with the data in the body | Definition | All bookings of one session type for several weeks | 1 | Switch to POST, add success and failure responses | Published and verified |
| 2 | Identify caller | 403 error with unknown numbers | An empty list counted as "exists" and the second step had no ID | Data | Incoming calls from new numbers | 2 | Check the first item and answer "new contact" | Published and verified |
| 3 | Confirmation email | Stopped sending | Expired mail connection | Connection | People waiting for confirmation | 1 | Reconnect the account | Published and verified |

## Recovery of what was lost

- Promised appointments reviewed: ___
- Confirmed in the calendar: ___
- To verify: ___
- To call: ___ (handed to: ___ on ___)

## Pending items and decisions

| What | Why it was not changed | When it is reviewed |
|---|---|---|
| Retry on the availability lookup | Isolated incident; watching for a week | YYYY-MM-DD |

## Provider report (if applicable)

- Affected endpoint:
- Number of failures and time of each:
- Error code:
- No credentials or personal data.
