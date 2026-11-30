# Script: how a lesson teaches

The lesson shape that works: **a concrete problem that hurts → one piece at a time → the cost of each piece → the complete design**. The reader should be able to predict the next step from the previous one.

## Standard arc (6–12 steps)

| # | Chapter | What happens in the scene | What the text does |
|---|---|---|---|
| 1 | `problem` / `setup` | The minimal working system (2–4 entities) | Introduces the scenario and the number that matters |
| 2 | `problem` | The same system under pressure: `heat`, high `cpu`, `slow` packets, `fail`, a bigger crowd | Shows the symptom, without giving the solution |
| 3–n | `technique` | **One** new piece per step (it drops in with a highlight) | Explains the idea and why it solves the problem |
| … | `tradeoff` | The cost of the piece: something goes down (`dead`), gets expensive, goes stale; `panel` with numbers | Makes the trade-off explicit |
| … | `case` / `problem` | A real case that breaks the previous solution | Motivates the next technique |
| n−1 | `solution` | The architecture that solves everything | Ties it together |
| n | `recap` | Final scene + summary `panel` | Lists what is left; one transfer sentence ("the same design works for…") |

Variations: **before/after** (refactoring, migration: steps alternate the old and new state), **incident** (timeline: all fine → failure → detection → mitigation → fix → postmortem), **flow tour** (each step advances the process "cursor": only the links already traveled stay active, the rest are `off`), **comparison** (same scene, two strategies in side-by-side steps, the HUD shows the difference).

## Writing each step

- **Title** = the claim of the step, not the component name. "Answer fast, process later" > "Queue".
- **Paragraph 1** = what changed and why. **Paragraph 2** = what to watch in the scene ("Notice the packets…") or the consequence.
- Short sentences, active voice, second person when it helps. New terms in `<span class="term">` on first appearance (with a definition in `glossary`). Commands, routes and technical names in `<code>`. One key number in `<b>`.
- **Callout**: `insight` (the general principle, the sentence the person will remember), `tip` (recommended practice, heuristic), `warn` (gotcha, risk), `next` (hook to the next step/lesson). At most one per step; skip it when it adds nothing.
- **changes**: 1–3 lines, each a verifiable change in the scene or HUD (`~ Latency 1400 → 180 ms`).
- **short**: a short noun or verb ("Spike", "Cache", "DLQ", "Idempotency").

## Metrics that tell the story

Pick 3–5 that **change** during the lesson and whose movement is the lesson:
- performance: latency (p50/p99), throughput; reliability: errors, lost, duplicated, availability; cost: USD/month, number of servers; queues: depth, age of the oldest message; data: cache hit rate, replica lag.
- Use `null` (—) before the metric exists in the story (e.g. hit rate before the cache).
- Set `good`/`warn` so the chip color tells the story along with the number.
- Plausible values that agree with each other (total latency = sum of the parts; cost grows with machines). If you cite a number in the text, it must match the HUD.

## Goals (`goals`)

4–5 items in the form "what the person will know", each pointing to the (0-based) step where it is taught. They get checked off as the person advances, so they work as a map and a reward.

## Anti-patterns

- A step that adds 3 components at once (the reader does not know where to look).
- A scene that does not change between two steps (then the text should be in a single step).
- Text that describes the diagram instead of explaining the why.
- Meaningless flows (packets moving where nothing is being taught): traffic should show the mechanics of the step.
- Decorative metrics that never change.
- Jargon without `term`/glossary; acronyms not expanded on first use.
- Starting with the solution ("Today we will learn Kafka") instead of the problem it solves.

## From repository to lesson (when the material is code)

1. Identify the main path (input → processing → storage → output) by reading routes/handlers, queues, database clients, external calls, `docker-compose`/IaC.
2. Choose the lesson question (e.g. "what happens when an order arrives?").
3. Map each real component to an entity and each call to a link; keep real names in the labels.
4. Script the journey of a request/message as steps; use `case` for failures the code handles (retries, timeouts, DLQ).
5. Do not draw what is not in the code; mark assumptions in the text ("assuming 3 replicas").
