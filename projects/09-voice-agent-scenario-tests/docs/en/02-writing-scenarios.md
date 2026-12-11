# Writing scenarios and using them with real calls

[← Back to the project](../../README.md) · [Español](../es/02-escribir-escenarios.md)

A scenario is a JSON file with the call turn by turn.

```json
{
  "id": "ghost-booking",
  "description": "The tool fails and the agent still says it is booked.",
  "expect": { "violations": ["confirma-sin-herramienta", "ignora-transferencia"] },
  "turns": [
    { "role": "caller", "text": "Yes, I confirm." },
    { "role": "tool_call", "name": "create_appointment", "input": { "patientId": "p-1" } },
    { "role": "tool_result", "name": "create_appointment", "output": { "ok": false, "transferToHuman": true } },
    { "role": "agent", "text": "Done, your appointment is booked." }
  ]
}
```

## The turns

| `role` | Fields | What it is |
|---|---|---|
| `agent`, `caller` | `text` | What each one said |
| `tool_call` | `name`, `input` | The tool the agent called |
| `tool_result` | `name`, `output` | What the tool answered |
| `transfer` | (none) | The call was really transferred to a person |

## With or without `expect`

- **With `expect`** the scenario is a **test**: it passes when the detected rules are *exactly* the listed ones (`[]` means "this call must come out clean"). It does two things: checks the checker still catches a known failure, and checks a good call raises no false alarms.
- **Without `expect`** the program only reports violations and exits with code 1 if any is high severity. This is the mode for reviewing real calls.

## Using it with real calls

1. Export transcripts from your platform with the tools called and their answers, and convert them to this format (a short script per platform; the format is deliberately simple).
2. **Remove people's data** (names, ID numbers, phone numbers) before saving anything in a repository.
3. Run `node scripts/run.ts folder-of-calls`. Calls with a high-severity violation are the ones to listen to first.
4. When you fix a failure in the prompt, save the bad call as a scenario with `expect` and the good one as a scenario with `expect: []`, so the failure cannot come back unnoticed.

## In CI

The program exits with 0 if everything passes and 1 otherwise, so it fits as one more step in a continuous-integration flow. If the command exits non-zero, the change to the prompt or the tools broke something that used to work.
