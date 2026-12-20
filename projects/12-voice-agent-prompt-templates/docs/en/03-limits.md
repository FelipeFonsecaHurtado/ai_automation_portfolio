# What these templates are and what they are not

[← Back to the project](../../README.md) · [Español](../es/03-limites.md)

- **They are a starting point, not a production prompt.** The businesses, tools, hours and figures are made up. A prompt that will serve real customers needs your tools, your policies and tests with real calls.
- **The patterns come from practice**, but every text is written from scratch for this repository, with fictional businesses. They contain no text, data or names from any client.
- **The validator checks patterns**, not quality. A section can exist and be badly written. [Project 06](../../../06-voice-agent-prompt-guide) explains the 20 rules and why they exist; [project 09](../../../09-voice-agent-scenario-tests) checks call transcripts; there are 20 examples here ([test calls](04-test-calls.md)), handwritten.
- **The tools are examples.** The names (`lookup_info`, `create_ticket`…) do not match any particular platform.
- **The sales and qualification templates make outbound calls.** Before calling someone you need their authorization and must follow your country's rules on commercial calls and personal data. The prompt only covers what the agent says, not the legal side.
- **Each template assumes a person on the phone who can say “no”.** The agent respects that “no” and, if asked not to be called again, logs it.
- **Size matters.** Each prompt is around 1,800 to 2,100 words; that is long on purpose, but if your platform has a limit, trim the objection and variable examples before the critical rules.
