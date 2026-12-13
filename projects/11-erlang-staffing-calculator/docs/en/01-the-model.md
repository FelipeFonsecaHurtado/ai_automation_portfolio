# The model, step by step

[← Back to the project](../../README.md) · [Español](../es/01-el-modelo.md)

The question: **how many people must be on the line, slot by slot, so that almost every call is answered quickly without burning the team out?** Answering it with the daily average fails: at 10:00 three times more calls arrive than at 19:00.

## 1. Workload (erlangs)

```
erlangs = calls in the slot × AHT / slot length (in seconds)
```

One erlang is "one person busy all the time". With 36 calls in 30 minutes and a 300 s AHT, the load is 36 × 300 / 1800 = 6 erlangs: six people working non-stop. With exactly six people the queue grows without limit, which is why you always need more people than erlangs.

**AHT** (average handling time) adds three parts: talk time, hold time with the customer on the line, and after-call work. The last one is often forgotten and it matters: the person is busy even if they are no longer talking.

## 2. Probability of waiting (Erlang C formula)

With `n` people and `a` erlangs, the probability that a call has to wait is:

```
B = Erlang B(a, n)               by recurrence: B0 = 1,  Bk = a·Bk-1 / (k + a·Bk-1)
P(wait) = B / (1 − (a/n)(1 − B))
```

The recurrence gives the same result as the factorial formula but does not overflow with large loads (with 500 erlangs, 500! does not fit in a number). A test checks it.

## 3. Service level and average wait

```
service level = 1 − P(wait) × e^( −(n − a) × target / AHT )
average wait  = P(wait) × AHT / (n − a)
```

"80% in 20 seconds" means that share of calls is answered in 20 s or less. The average wait is over **all** calls, including those that do not wait at all.

## 4. How many people on the line

The program looks for the smallest number of people `n` that meets **both** conditions:

- the service level reaches the target, and
- occupancy (`a / n`) does not go above the cap. Without a cap, the service level could be met while people are busy almost all the time, and any peak overwhelms them.

If there are no calls in the slot, 0 people are needed.

## 5. How many people to schedule (shrinkage)

```
to schedule = on the line / (1 − shrinkage)   rounded up
```

Shrinkage is the share of paid time when a person is not available: breaks, training, meetings, absenteeism. With 30% shrinkage, for every 7 people on the line you need to schedule 10.

## 6. With a voice agent answering first

If the scenario has `voiceAgent`, a second plan is calculated:

```
calls reaching people = calls × (1 − share)  +  calls × share × transferRate
blended AHT           = weighted between the normal AHT and the AHT of transferred calls
```

Calls the agent resolves alone no longer reach a person; the ones it transfers arrive with a different AHT (the person picks the case up). The report shows how many fewer people are scheduled. **It does not include the cost of the voice agent**: for that there is [project 10](../../../10-voice-agent-cost-calculator/README.md).

## What not to trust

- **Erlang C assumes nobody hangs up while waiting.** In real life people do, and that makes the model ask for somewhat more people than needed. It is the known bias of Erlang C; a model with abandonment (Erlang A) fixes it and is not part of this project.
- **It does not build shifts.** It gives people per slot, not who starts when or when they eat. "Person-hours" is the sum of what is scheduled per slot.
- **It assumes a single group of people** who can take any call. With several queues or skills (sales, support, languages) you need a multi-skill model.
- **The results depend on good volume and AHT data.** An AHT underestimated by 10% shows up quickly in service.
