# Docs mode: architecture tour of an existing system

Same engine, same look. The purpose changes: instead of *teaching a concept*, **show how a real system works**, for the boss, the team, a customer, an onboarding, an architecture review, a postmortem.

Enable with `"meta": { "mode": "docs" }`. Full example: `examples/orders-architecture.docs.json`.

## What changes in the interface

| Course (default) | Docs (`mode: "docs"`) |
|---|---|
| Course · N lessons | System · N views |
| Lesson 1 of 3 | View 1 of 3 |
| In this lesson | In this walkthrough |
| You will learn | Key points |
| What changed | In this step |
| Next lesson / Finish course | Next view / End of tour |
| Search lessons & concepts… | Search components & flows… |
| Progress card, ✓ for completed lesson, "Lesson complete" toast | hidden |
| Lesson chapters (problem, technique…) | architecture chapters (below) |

Any text can still be overridden with `meta.strings` (keys in `STRINGS`/`DOCS_STRINGS` in `app.js`), e.g. `"strings": { "inThisLesson": "In this process" }`.

In the JSON the names are still `lessons`/`steps`: a "lesson" here is a **view** (a flow, a subsystem, a layer).

## Architecture chapters

| `chapter` | Label | Color | Use for |
|---|---|---|---|
| `overview` | Overview | sand | the whole system on one screen (first step of each view) |
| `component` | Component | blue | the role of one piece |
| `flow` | Flow | violet | the path of a request/message |
| `data` | Data | teal | where the data is born, lives, is copied |
| `integration` | Integration | sand | third parties, external APIs, webhooks |
| `failure` | Failure | red | what happens when X goes down |
| `decision` | Decision | amber | why it is the way it is (trade-offs, ADRs) |
| `risk` | Risk | rose | tech debt, fragile points |
| `proposal` | Proposal | green | what it would look like (use `ghost` for what does not exist yet) |
| `recap` | Summary | ink | closing |

Lesson chapters also work in docs mode, and vice versa. Custom chapters: `"meta": { "chapters": { "sla": { "label": "SLA", "tone": "green" } } }` (tones: `red blue green amber violet sand ink rose teal`).

## Recommended structure

One system = one module; each **view** answers a question from the audience:

1. **How a request/order crosses the system** (the main view; 6–8 steps)
2. **Asynchronous processing** (queues, jobs, events, retries)
3. **Data** (databases, caches, replicas, backups, what is the source of truth)
4. **Failures and resilience** (what goes down, how we detect it, how we recover)
5. **Deploy and environments** (CI/CD, regions, zones, VPC)
6. **Current state × proposal** (the same drawing with `ghost` and `proposal`)

Inside a view:
- **Step 1 `overview`**: the complete final scene, all links, light traffic. The text names the pieces in one or two sentences.
- **Following steps**: **focus**. The same scene, with whatever does not matter in the step faded out; traffic shows only the stretch for the step. Nothing moves, so the audience never gets lost.
- **Last step**: `decision` or `recap` with a `panel` (decisions, open items, numbers).
- **Every main box has `inside`** (see `inside.md`): the tour shows the service level; the click shows the implementation.

## Focus pattern (spotlight)

```jsonc
// step 2: only client → gateway → API in focus
"entities": { "db": { "dim": 1 }, "broker": { "dim": 1 }, "worker": { "dim": 1 } },
"links":    { "w": { "dim": true }, "e": { "dim": true }, "k": { "dim": true } },
"flows":    [{ "route": ["c", "g"], "bounce": true, "rate": 1.6 }]
```
- `dim` (0–1) works on any entity and is animated; `dim: 0.6` = context ("still relevant, but not the subject").
- `dim: true` on a link fades the stroke and the label.
- Since everything inherits from the previous step, at each step you only light up what enters focus and fade what leaves it. On the final step, reset all `dim`.

## Fidelity to the real system

- Start from the structure: `node SKILL_DIR/scripts/harvest.mjs <repo> --mode docs --out .iso-explainer/<id>/structure` reads package manifests and workspaces, `docker-compose`, Dockerfiles, Kubernetes manifests and `.env` examples. It writes `structure.md` (read it), `structure.json`, and `structure.course.json`: a docs course skeleton with every candidate component, its look and its links, one overview step and one focus step per component. Everything in it is a **candidate**, listed with the files that suggest it. Confirm each component and link in the code, drop tooling, add what the files do not show (a queue configured in code, an external API called by URL), then copy the skeleton to `course.json` and write the texts and the `inside` of each component. Exit code 3: nothing recognisable was found; read the code by hand.
- Read the code/infra before drawing: entrypoints, handlers, database/queue clients, external calls, `docker-compose`, Helm/Terraform, CI.
- Use the **real names** (services, queues, tables, events, routes) in labels and `<code>`.
- Numbers in the HUD: only if they come from measurement (dashboards, logs). Otherwise omit `metrics` or say in the `summary` that they are illustrative.
- `badge` on the view marks the scope: `"badge": { "text": "current state · Nov 2026", "icon": "calendar" }`.
- Assumptions go in the text ("assuming 3 replicas"); proposals go as `ghost` + the `proposal` chapter.
- `meta.credit` for the team/author; `meta.tabs` with `href` can point to the repository, ADRs or runbooks.

## Presenting

Fullscreen on the stage (⤢ button), keyboard arrows advance, `R` replays the step, `Space` pauses traffic, double click zooms into a detail. The single HTML file can be attached, published or opened offline in the meeting; direct links to a step: `index.html#/order-flow/4`.
