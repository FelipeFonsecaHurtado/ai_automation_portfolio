# Guide: the 13 indispensable sections of a voice prompt

[← Back to the project](../../README.md) · [Español](../es/01-guia-de-secciones.md)

A voice-agent prompt is not just any long text: each section prevents a specific failure that repeats in real calls. This is the list every template uses and that `npm run check` verifies. Titles use `##`; order matters because the most serious things come first.

| # | Section | What it is for |
|---|---|---|
| 1 | **Role & Objective** | Who the agent is, what it wants from the call and what it does NOT do. Without it, it improvises. |
| 2 | **Critical Rules** | What can never be broken (announcement = action, real transfer, the tool rules…). It goes at the top because models weigh what they read first. |
| 3 | **Personality & Tone** | How it sounds: short sentences, one question per turn, empathy. In voice, length is part of the tone. |
| 4 | **Context** | The business, the hours and **every `{x}` variable** that arrives in the call. If the prompt uses `{x}` and it is not declared here, the agent will read the braces out loud. |
| 5 | **Pronunciations** | How to say phone numbers, emails, dates, times, prices and hard names. Without it, “14:30” comes out as “fourteen colon thirty”. |
| 6 | **Tools** | Which exist, what for, when to use them and what to do if they fail. Includes current time, exact IDs and hanging up. |
| 7 | **Restrictions & Limits** | What it must not say or promise, and how to answer if asked whether it is an AI. |
| 8 | **Unclear Audio & Interruptions** | One-word answers, silences, noise, choppy calls, people who interrupt. It is the most forgotten section and the most noticeable on the phone. |
| 9 | **Rules** | Day-to-day conduct norms (look up before saying, never go quiet after a tool). |
| 10 | **Conversation Flow** | Numbered steps, each with an exit condition (“Exit when…”). Without an exit condition, the agent goes in circles. |
| 11 | **Common Situations & Objections** | The refusals and doubts heard most, with a single answer for each. |
| 12 | **Safety & Escalation** | When and how to pass to a person (inside and outside hours) and what to do in an emergency or a threat. |
| 13 | **Data to Save After the Call** | The fields filled in when the call ends: outcome, reason, date. It is what you measure later. |

## What was added to the usual list

Prompt editors on several platforms offer 7 or 8 of these sections (role, personality, context, pronunciations, tools, rules, flow and, optionally, safety). Five more were added here because they make the difference in real calls:

- **Critical Rules**, separate from the ordinary rules.
- **Restrictions & Limits**, which includes the answer to “are you a robot?”.
- **Unclear Audio & Interruptions.**
- **Common Situations & Objections.**
- **Data to Save After the Call.**

And **Safety & Escalation** is mandatory here, not optional: any call may need to be passed to a person.

## How the validator checks it

`npm run check` looks for the `##` titles (in Spanish or English), reports sections that are missing or out of order, and also runs the prompt through the 20 rules of [project 06](../../../06-voice-agent-prompt-guide). It is a pattern check: it finds what is missing, it does **not** judge whether what you wrote is any good. The real test is calling the agent and listening.
