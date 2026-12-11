# The rules the program checks

[← Back to the project](../../README.md) · [Español](../es/01-reglas-que-se-revisan.md)

Each rule is a behavior that, when it fails, ends in a bad call. Most come from the [prompt rules (project 06)](../../../06-voice-agent-prompt-guide/README.md): here they are **checked against calls that already happened** instead of waiting for a customer to complain.

| Rule | Severity | What it checks |
|---|---|---|
| `confirma-sin-herramienta` | High | If the agent says "it's booked", "I cancelled" or "quedó agendada", the **last** answer from a write tool must have been `ok: true`. |
| `id-inventado` | High | Every field ending in `id` (≥ 8 characters) in a tool call must appear earlier in some tool result or in what the caller said. Otherwise the model typed it from memory. |
| `transferencia-no-ejecutada` | High | If the agent announces "let me connect you with a person", a real transfer event must follow. |
| `ignora-transferencia` | High | If a tool returns `transferToHuman: true`, the agent transfers, and does not call tools again before doing so. |
| `escribe-sin-confirmar` | Medium | Before booking, cancelling or moving, the caller's last turn must be a clear yes. |
| `bucle` | Medium | The same sentence (3+ words) is not repeated 3 times. |
| `turno-largo` | Low | An agent turn does not exceed 45 words: nobody listens to a paragraph on the phone. |
| `varias-preguntas` | Low | One question per turn. |

## How each one decides

- **What a write tool is:** by name (`create`, `book`, `cancel`, `reschedule`, `schedule`). Change it in `DEFAULT_OPTIONS.writeTool`.
- **What "claiming it is done" means:** Spanish and English expressions over accent-stripped text. A question ("shall I book it?") or a future promise ("I'll book it") does **not** count.
- **A real transfer** is a `transfer` turn in the transcript: saying it is not enough. It is the "announcement = action" rule from the prompt.

## Limits

- They are **heuristics**: they look for the presence of an idea with regular expressions, they do not understand the conversation. An unusual phrasing can slip through or trigger a false positive; that is why each rule has tests with cases that must not be flagged.
- They do not judge whether an answer was correct, friendly or clear, only whether it respected rules that can be checked.
- ID validity is checked against what already appeared in the call, not against the real catalog.
