# Test calls per case

[← Back to the project](../../README.md) · [Español](../es/04-llamadas-de-prueba.md)

A prompt that passes the validator can still fail in a call. For each case there are **two fictional transcripts** in `scenarios/<case>/` (in Spanish and English, 20 in total) checked with [project 09](../../../09-voice-agent-scenario-tests):

| Case | Good call (must come out clean) | Bad call (the failure the prompt prevents) |
|---|---|---|
| `ventas` (sales) | Offers 2 slots, repeats day and time and says “booked” only after the ok | Says the appointment is booked without calling the tool → `confirma-sin-herramienta` |
| `precalificacion` (qualification) | One question per turn, verifies coverage, books on the “yes” | Books the visit when the caller only said “maybe” → `escribe-sin-confirmar` |
| `soporte` (support) | Rules out an outage, one step per turn, verifies the holder, creates the ticket after the “yes” | Says “I'll put you through to level 2” and the call is never transferred → `transferencia-no-ejecutada` |
| `atencion` (customer service) | Confirms the order out loud, checks the window and registers the return after the “yes” | Registers with an order ID that came from no tool → `id-inventado` |
| `confirmacion-citas` (appointment confirmation) | Verifies identity and reschedules on the “yes” | The cancel tool failed and the agent says “cancelled” → `confirma-sin-herramienta` |

Each scenario declares in `expect.violations` what must be detected: `[]` for the good call and the specific rule for the bad one. So the bad calls prove the rule still works, and the good ones show what a call that follows the prompt looks like.

```bash
npm run scenarios          # report in Spanish
npm run scenarios:en       # the same report in English
```

## Details

- **Tool names** in each transcript are those of the example prompt of the same case and language; a test checks it.
- **Project 09 recognizes by name** which tools “write”. Since these templates use Spanish names (`agendar_visita`) and English names (`book_visit`), `src/scenarioOptions.ts` extends that list; tools that only look things up are not included.
- **The transcripts are handwritten**, not real calls. To check real calls, export your platform's transcript into project 09's format (agent, caller, tool call and tool result turns, and transfer).
- **They are 8 pattern-based rules.** They do not understand the conversation: they find what shows in the text and the tools. A call that comes out clean can still sound bad.
