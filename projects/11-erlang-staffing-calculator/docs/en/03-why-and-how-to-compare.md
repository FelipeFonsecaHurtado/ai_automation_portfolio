# Why this calculator and how to compare it with others

[← Back to the project](../../README.md) · [Español](../es/03-por-que-y-como-contrastar.md)

There are many Erlang C calculators on the internet, some very good. This one does not try to replace them. It is here for four reasons, and **we invite you to compare it** with the others.

## Why it is here

1. **It is open and auditable.** Every step is in [the model](01-the-model.md) and in a short code file. Many online calculators do not show their formula: you enter numbers and get a result you cannot check.
2. **It states its limits.** Erlang C assumes nobody hangs up while waiting and tends to ask for more people than needed. That is written here, in the report and in the documentation.
3. **It includes what almost nobody forgets but many omit:** shrinkage, an occupancy cap and an AHT split into three parts.
4. **It compares with a voice agent.** It shows how many fewer people are scheduled if an agent answers first and transfers part of the calls, with a different AHT for the transferred ones.

## How it was checked

In the tests, the results are compared with an **independent** Python implementation that uses the direct formula with powers and factorials (this project uses a stable recurrence). They agree to the sixth decimal in five cases. There are also coherence tests: with one person fewer the target is not met, more people never make service worse, and large loads do not overflow.

## How to compare it

Use the same data in another Erlang C calculator and compare. This case is easy to reproduce:

| Input | Value |
|---|---|
| Calls in a 30-minute slot | 75 |
| AHT | 240 seconds (talk + hold + after-call work) |
| People on the line | 12 |
| Service-level threshold | 20 seconds |

Expected result: a load of **10 erlangs**, a **44.9%** probability of waiting and a **61.96%** service level (with 11 people, a 68.2% probability of waiting). If another calculator gives something close, the formula agrees.

## Why results may differ

- **AHT:** some calculators only ask for talk time and leave out after-call work. A lower AHT gives fewer people.
- **Shrinkage:** some add it, others return only people on the line. Compare "on the line" with "on the line", and "to schedule" with "to schedule".
- **Occupancy cap:** it is applied here and it can ask for more people than the service level alone. Some calculators do not have it.
- **Rounding and slot size:** an hourly calculator and a 30-minute one give different things if volume changes within the hour.
- **Abandonment:** those that use Erlang A (people who hang up) ask for fewer people than Erlang C.

If you find a difference that these points do not explain, that is a good reason to open an *issue*.

## What it is not

It is not a workforce management tool. It does not build shifts, schedule breaks, handle several queues or forecast calls. It calculates **how many people are needed per slot** and explains it.
