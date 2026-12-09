# What a good voice prompt must have

[← Back to the project](../../README.md) · [Español](../es/02-lista-de-un-buen-prompt.md)

A complete, checked template is in [`examples/prompt-base.en.md`](../../examples/prompt-base.en.md) (Spanish version: [`prompt-base.md`](../../examples/prompt-base.md)). Anything marked "CHANGE HERE" is what you adapt.

## Structure (in this order)

1. **Role & Objective.** Who it is and what it does, in 2 or 3 lines.
2. **Critical rules.** The 5 or 6 that cannot fail, at the very top and numbered (announcement = action, real transfer, booking = tool, exact IDs, already-said data, no loops).
3. **Personality & Tone.** Short sentences, one question per turn, varied wording, no narrating internal steps, language.
4. **Context.** Short, stable facts: address, hours, what is offered. Long data goes to a knowledge base.
5. **Pronunciations.** Phone numbers, emails, dates, times, prices, IDs and hard names, with input → output examples.
6. **Tools.** A closed list, when to use each, what to do if they fail and when NOT to use them.
7. **Rules.** The general ones: check before stating, the agent's turn after a result, medical questions, off-topic, interruptions.
8. **Conversation flow.** One step per situation, each with "Exit when…".
9. **Safety & Escalation.** Inside and outside business hours, emergencies, what to say if the transfer fails.

## Platform details that save surprises

- **Variables.** Only **single-brace** `{name}` ones are filled. Double-brace `{{name}}` arrive as "NOT SET". The checker flags it.
- **Initial message.** In some modes it is spoken verbatim; in others you must write "Say exactly: '…'". If the initial message already asks a question, the flow must say **don't repeat it** and wait.
- **Keypad.** For ID numbers and phone numbers it is usually more reliable than voice: ask for it on the keypad, never read it aloud, and confirm with the name (or read the phone back for confirmation). When a keypad digit arrives, the turn is the agent's immediately.
- **Language.** If you lock the language ("Spanish only"), configure no secondary languages. If the voice speaks a language that is not the model's native one, a pacing line ("speak slowly and clearly") helps.
- **Date and time.** With a tool (`get_current_time`), always.
- **Hang up and transfer** are platform tools: describe them in the prompt as silent actions.
- **Silence re-engagement.** Also write the "are you still there?" message: if an action was pending (query, save, transfer), it must **run it**, not just ask.
- **Temperature and reasoning.** For rule-heavy flows, a moderate temperature and testing the model version with real calls; a newer model doesn't always follow a prompt written for another one better.
- **Length.** Above ~3,500 words, move data to the knowledge base.

## How to test a prompt (before and after changing it)

1. Run the checker: `npm run check` (or `node scripts/check.ts my-prompt.md en`). Fix the serious ones first.
2. Make 5 test calls, one per path: the normal one, data the caller already gave, a failing tool, a caller asking for a human, an off-topic question.
3. Read the transcript, not the outcome: any silence after "one moment"? Did it confirm something the tool didn't? Did it repeat a question?
4. One change at a time. If you change five things and it improves you don't know which helped; if it worsens, neither.
5. Keep the previous prompt and note **which problem** each change fixes (see project 03's change log).

## What the checker does NOT do

It looks for the presence of each idea with regular expressions, in Spanish and English, and flags a set of phrases that contradict the rules (“say it is booked even if the tool fails”, “make it up”, “ignore errors”). It doesn't understand whether a rule is **well written**, can't catch every possible contradiction and doesn't know if the flow is correct: it helps you not forget things; it doesn't replace test calls.
