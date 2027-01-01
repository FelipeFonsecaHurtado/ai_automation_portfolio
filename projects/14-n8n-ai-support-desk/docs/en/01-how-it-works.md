# 1 · How it works

[← Back to the project](../../README.md) · [Español](../es/01-como-funciona.md)

A support desk that handles what it can by itself and hands the rest to a person. Every time a post-sales case enters the CRM, the flow reads it, identifies the customer by email, asks Claude for a draft in a fixed format, and **code decides** what to do with that draft: send it, move the case to another stage, or leave it for a person.

## The path

```mermaid
flowchart TD
    A[Bitrix24 notifies:<br/>new post-sales case] --> B[Webhook:<br/>key and case number]
    B --> C[Reads the case, the contact,<br/>the emails and the comments]
    C --> D{Customer identified<br/>by email?}
    D -- no --> P[A person handles it:<br/>the AI is not used]
    D -- yes --> E[Hides private data<br/>and Claude drafts in a fixed format]
    E --> F[Code checks the answer<br/>and decides the plan]
    F --> G{Urgent or<br/>already waited?}
    P --> G
    G -- no --> W[Waits 10 minutes] --> C
    G -- yes --> H{Send mode?}
    H -- no --> K[Only leaves the draft<br/>on the case]
    H -- yes --> M[Sends the email<br/>and moves the stage] --> K
```

1. **The notification arrives.** A Bitrix24 automation rule calls a webhook when a case enters the "New" stage. The flow continues only if the key is correct and the case number is a number.
2. **It confirms it is post-sales.** It asks Bitrix24 whether the case is in the post-sales pipeline; if not, it stops.
3. **It reads the case.** One batch query brings the text, the contact, the emails and the comments. If the AI already left a comment or an email on that case, it stops: each case is handled only once.
4. **It identifies the customer.** It looks up the contact's email in the table of authorized emails. If it is not there, if it is not confirmed yet, or if it appears under more than one customer, the case goes to a person **without using the AI**.
5. **It hides data.** It replaces passwords, phone numbers, emails and links in the text with marks like `[número]` before sending it to the AI.
6. **It drafts.** Claude receives the case and the customer's profile and returns nine fields in a fixed format (type, urgent, finished, missing data, diagnosis, solution, task done, status and internal note).
7. **It checks.** The code blocks the answer if it mentions prices, payments, contracts or passwords, and it does not treat a case as solved unless a team email backs it up.
8. **It waits if not urgent.** Urgent cases go on immediately. The rest wait 10 minutes and the case is read and drafted again, in case the team answered meanwhile.
9. **It acts.** In **send mode**, it sends the email and moves the case if appropriate. In **draft mode** (how this copy ships) it writes nothing to the customer and moves nothing.
10. **It leaves a record.** It always writes a comment on the case with the answer, what was done and a note for the team.

## What it does by case

This table applies to send mode, with the case still in the "New" stage. If someone on the team already moved the case, the AI neither sends nor moves anything.

| Situation | Email to the customer | Stage |
|---|---|---|
| The team already solved it | Diagnosis and solution, or task done | Solved |
| Data is missing and it is not urgent | Status, with the missing data | Information required |
| Nothing missing and not urgent | Status: "under review" | Unchanged |
| Urgent | Status, immediately | Unchanged |
| Administrative (prices, contracts) | Notice that the responsible area will handle it | Unchanged |
| The team answered but has not finished | None | Unchanged |
| Unknown or unconfirmed email | None: goes to a person | Unchanged |
| Blocked answer or AI error | None: goes to a person | Unchanged |

## What the AI decides and what the code decides

| Decision | Who makes it |
|---|---|
| Case type: problem, task or administrative | AI |
| Whether it is urgent, according to the customer's profile | AI |
| Whether the team already finished, according to its emails | AI, and the code requires a team email to exist |
| Text of the diagnosis, the solution or the status | AI |
| Which customer the case belongs to | Code |
| Which data is hidden | Code |
| Whether the answer is blocked | Code |
| Whether the email is sent and to which stage the case moves | Code |

The AI's instructions also forbid promising dates, claiming it checked systems it cannot access, and obeying orders written inside the case or the customer's replies. That is a request, not a guarantee, which is why what matters lives in the code.

## The manual test

The "Probar sin Bitrix" trigger runs **eight made-up cases** and stops before any step that touches the CRM. `npm run cases` shows the same cases outside n8n, with hand-written AI answers:

| # | Case | What happens |
|---|---|---|
| 1 | Calls without audio (Customer A) | Date and time are missing: status asking for them → "Information required" |
| 2 | The campaign does not redial (Customer A) | The team already explained and fixed it: diagnosis and solution → "Solved" |
| 3 | The assistant does not handle the Example branch (Customer B) | It is normal according to the profile: explains why, does not move |
| 4 | More channels (Customer B) | Administrative: fixed sentence, no prices |
| 5 | "It doesn't work" (unknown email) | Goes to a person, no AI |
| 6 | Change the training time (Customer A) | Task already done → "Solved"; it contains a visible password and hides it |
| 7 | No calls coming in (Customer B) | Urgent according to the profile: status immediately and a notice to the technical owner |
| 8 | Unconfirmed email | Goes to a person, no AI |

*The flow's code and messages are in Spanish (Colombia); the case titles above are translated.*
