# Rules for voice-agent prompts, with before / after examples

[← Back to the project](../../README.md) · [Español](../es/01-reglas-con-ejemplos.md)

> Every rule comes from a failure seen in real production calls. The examples are fictional and rewritten; none is text from a client.

A voice prompt is not read: it is **heard, turn by turn**. What is a detail in a chat (an extra sentence, a double question) is a lost call on the phone. The rules are ordered from most to least damaging. This project's checker (`npm run check`) looks for each one.

## 1. Announcement = action

**The failure.** The agent says "one moment, let me check" and goes silent: the tool was never called, the caller waits for the agent and the agent waits for the caller.

| Before | After |
|---|---|
| "When you have the email, say you are saving the details." | "If you say 'one moment, saving your details', call `create_patient` in that same turn. If you won't call anything, don't say a waiting phrase: ask the next question." |

## 2. Real transfer

**The failure.** The agent says "connecting you to a person" without running the transfer, then says "almost there" while the caller waits on a line nobody will answer.

| Before | After |
|---|---|
| "If they ask for a person, transfer the call." | "Never say 'I'll transfer you' without running the tool in that turn. If you are still talking to the caller after calling it, the transfer failed: say once 'I couldn't transfer the call right now' and offer to keep helping. Never say 'still trying'." |

Add-on: when the caller asks for a human, offer **once** to help them yourself ("it's usually faster"); if they insist, sound annoyed, or something already failed, transfer with no more questions.

## 3. Booking = tool (don't over-confirm)

**The failure.** The agent confirms an appointment the system never created (the tool failed or was never called). The person shows up and it doesn't exist. The most expensive error, because everything seems fine.

| Before | After |
|---|---|
| "When they pick a time, book it and confirm." | "Never say it is booked unless `create_appointment` returned success in THIS call. Before closing, check in order: does the patient exist? did they say 'yes' to the repeated slot? did the tool return success? If anything is missing, do it now." |

On the tool side (see project 03): return a message for the model, "do NOT confirm, offer another time", when the system rejects the booking.

## 4. Exact IDs

**The failure.** Models miscopy long IDs (one character changes) or read them aloud. The next tool receives an ID that doesn't exist.

| Before | After |
|---|---|
| "Use the doctor ID to check the calendar." | "Copy `doctor_id` exactly as the tool returned it, not a single character changed, and never read it aloud. To confirm with the caller use the name, not the ID." |

Project 03 adds the code-side safety net (repairing near-identical IDs); the prompt rule reduces how often it is needed.

## 5. If a tool fails

**The failure.** No instruction: the agent invents the result, retries forever or goes mute.

| Before | After |
|---|---|
| *(nothing)* | "If a tool fails, retry once without narrating it. If it fails twice, say 'I couldn't complete that right now' and follow the Escalation. Never invent the result." |

## 6. Don't repeat in circles

**The failure.** A lookup fails, the agent asks again, it fails again, and the caller hangs up annoyed.

| Before | After |
|---|---|
| "If you can't find the doctor, ask for the name again." | "If you are about to ask the same question a third time, if the caller refuses your offer twice, or a lookup fails twice, don't start over: apply the Escalation in that same turn." |

## 7. Already-said data

**The failure.** The caller says "I'd like a follow-up with the cardiologist for March" and the agent asks "which specialty?" and "for when?".

| Before | After |
|---|---|
| "Ask for specialty, visit type and date." | "Extract everything the caller already gave from each sentence and never ask for it again. If they gave a month ('for March'), use it as the search start date." |

## 8. Short turns, one question per turn

On the phone people remember **one** thing. Ask for 1 or 2 short sentences per turn and a single question. Vary the wording ("never say the same sentence twice in a row") so it doesn't sound like a recording. Offer at most **2 options** per turn; reading five names is the shortest path to "sorry, what?".

## 9. Time comes from a tool

**The failure.** The agent "knows" the date from the prompt and is wrong; or the prompt carries a written offset like "UTC-8" that stops being true the day the clocks change.

| Before | After |
|---|---|
| "Today is December 8. We are on UTC-5." | "Before querying a calendar call `get_current_time`. Never compute dates or time zones from memory; if you need to convert, use the tool." |

Date math ("in three business days"), time-zone conversion and any arithmetic are **delegated to a tool or the server** (project 01). The model talks; the code computes.

## 10. Pronunciations

What the model reads wrong, it reads wrong every time. A "Pronunciations" section with **input → output** examples fixes most of it:

- **Phone numbers:** grouped in twos or threes, with your country's rhythm.
- **Emails:** "@" = "at", "." = "dot", "-" = "dash", "_" = "underscore"; spell with words ("c as in cat").
- **Dates and times:** "Month Day", year only if not the current one; "14:30" → "two thirty in the afternoon"; if a tool returns ISO, convert before speaking.
- **Prices:** "$370,000" → "three hundred seventy thousand pesos".
- **ID numbers:** never read aloud; confirm with the person's name.
- **Hard names** (brands, surnames, acronyms): write how they are said, for example with hyphens.
- **Pauses:** if the platform allows it, mark short pauses before a question or after giving a figure.

## 11. Tools: which exist and when NOT to use them

List **all** tools with one line each and add "no other tool exists: don't try tools that are not on this list". Add a "When NOT to use tools" block (greetings, facts already in context): it avoids useless calls that stretch silences.

- Say **when** to call each one and what it needs first (for example "`find_patient`: only after receiving the ID number").
- Writing tools (create, cancel) are called **once** and only with the caller's explicit "yes".
- When rescheduling: create the new appointment first and cancel the old one **only if that worked**.

## 12. Flow with exit conditions

Every flow step says when it ends: "Exit when `create_appointment` returned success and you told the caller". Without an exit condition the agent lingers in the previous step or jumps ahead unfinished.

## 13. Escalation with business hours

Define **two paths**: inside business hours (fixed phrase + transfer in the same turn) and outside (state opening hours and offer other help). An agent promising to transfer at 11 pm to a line nobody answers is worse than offering nothing.

## 14. Out-of-scope topics

A fixed redirect line ("On this line I can only help with appointments. Shall we continue?") keeps the agent from opining on anything. For medical or legal questions: **don't interpret**, refer to the specialist; if an emergency is described, transfer.

## 15. Closing and hanging up

At the end: one goodbye sentence and the hang-up tool **silently**. No audio afterwards. Without this the agent says goodbye twice or hangs up without a word.

## 16. What does not belong in the prompt

Long lists (staff, prices, insurers, FAQ) **do not belong in the prompt**: beyond ~3,500 words the model loses focus. They go in a knowledge base queried by a tool. If the prompt keeps growing, a tool is probably missing, not more text.

---

## And the post-call evaluation side

The fields filled when the call ends (did it book? transfer? why?) matter as much as the prompt, and turn to noise if written carelessly.

- **Tie the truth condition to the tool.** "`booked` = TRUE only if the transcript shows `create_appointment` with a successful response. If it failed or didn't run, FALSE even if a doctor or date was mentioned." Otherwise the field measures what the agent *said*, not what *happened*.
- **Separate "said it would transfer" from "transferred".** Two fields: one for the executed transfer, one for the failed one (said it would transfer and the call went on).
- **Default value "not asked".** For yes/no answers use three values (`yes`, `no`, `not_asked`): a plain "false" can't tell "said no" from "never asked" and ruins reports.
- **One field per transfer reason** (asked for a person, couldn't find the doctor, ID failure, loop…) tells you which part of the flow to improve.
- **An explicit definition of "mission accomplished"**, with what counts and what doesn't (hung up before resolution, technical failure, silence).
