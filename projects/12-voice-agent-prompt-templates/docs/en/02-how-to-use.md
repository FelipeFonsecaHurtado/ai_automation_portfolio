# How to use a template (and what the example is for)

[← Back to the project](../../README.md) · [Español](../es/02-como-usar.md)

Each case comes in **two versions**, generated from the same source (so they never drift apart):

| Version | File | What for |
|---|---|---|
| **Copy-and-paste template** | `prompts/<case>/en/template.md` | The one you copy. It has the 13 sections and the parts you must change marked with **✏️ CHANGE HERE**. |
| **Filled-in example** | `prompts/<case>/en/example.md` | How the template should look after filling it in, with a made-up business. Use it to see the expected level of detail. |

Cases: `ventas` (sales), `precalificacion` (lead qualification), `soporte` (level 1 support), `atencion` (customer service), `confirmacion-citas` (appointment confirmation). The folder names are in Spanish; the files inside `en/` are in English.

## Step by step

1. Open the **template** for the case closest to yours and, next to it, the **example**.
2. Find each mark. There are two kinds:
   - **Full line** `> ✏️ CHANGE HERE — Tools: …`: replace it with the content of that part (tools, restrictions, qualifying questions…). The instruction says what to put; the example shows what it looks like.
   - **Inside a sentence** `[CHANGE HERE: agent name]`: replace just that bracket.
3. **Do not touch what is not marked.** Those are the indispensable rules (announcement = action, real transfer, exact IDs, silent hang-up…). If you change them without knowing why, the failures they prevent come back.
4. Delete the comment at the top (`<!-- TEMPLATE … -->`).
5. Check your prompt:

```bash
node scripts/check.ts my-prompt.md en     # or: npm run check:mine
```

The validator reports which sections are missing, whether you left a mark unreplaced, whether you use an `{x}` variable you did not declare in Context, and which project-06 rules are not met. It exits with code 1 if anything is serious.

6. **Call the agent and listen.** A prompt that passes the validator can still sound bad.

## If your platform uses other names

The template's tools (`lookup_info`, `book_advisor`, `create_ticket`…) are example names. Change them to your platform's **throughout the prompt**, not only in the tool list, and keep `get_current_time` if your platform provides the time another way: what matters is that the agent never works out the time from memory.

## To modify the repository's templates

Templates are generated; they are not edited by hand. The source is in `sources/` (one `.md` per case and language, plus shared pieces in `sources/_shared/`) and is regenerated with `npm run build`. `npm test` and continuous integration fail if the generated files do not match their source.
