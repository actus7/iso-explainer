# Course schema

A course is a JSON file (or an `.mjs` with `export default {...}`, useful for generating steps with code). The build resolves the conveniences below and embeds the result in the HTML.

```jsonc
{
  "meta": { ... },                 // brand, language, tabs, credits
  "metricDefs": { ... },           // custom metrics (besides the built-in ones)
  "legendDefs": { "req": "order" },// renames legend items across the whole course
  "glossary": { "term": "definition" }, // tooltip on <span class="term">term</span>
  "insides": { "key": { ... } },   // internal views (see inside.md); entities use "inside": "key"
  "looks": ["./looks/x.mjs"],      // looks written for this course (see looks.md); entities use "look": "name"
  "art": { "acme": "./art/acme.svg" }, // SVG artwork (logos) for block faces (see looks.md); blocks use "art": "acme"
  "defs": { "entities": {}, "links": {} }, // global templates (optional)
  "modules": [ ... ],
  "lessons": [ ... ]               // array of lessons (or an object { id: lesson })
}
```

## meta

| Field | Type | Use |
|---|---|---|
| `id` | string | localStorage prefix (progress, theme). Generated from the title if omitted. |
| `mode` | `"course"` (default) \| `"docs"` \| `"story"` | `docs` = architecture tour (`architecture-mode.md`); `story` = story of the decisions, with `date`, `decision` and `sources` per step (`story-mode.md`). |
| `chapters` | `{ key: { label, tone } }` | Custom chapters (tones: `red blue green amber violet sand ink rose teal`). |
| `title` | string | `<title>`, OG, default brand name. |
| `description` | string | meta description / OG. |
| `locale` | language tag: `"en"`, `"pt-BR"`, `"es"` (built-in UI), or any other (e.g. `"fr"`, `"de"`, `"ja"`) | Interface texts, numbers, voice. For a language without built-in UI, also translate the UI words through `strings`. |
| `currency` | ISO 4217 | For `format: "money"` metrics (default USD). |
| `brand` | `{ name, highlight }` | `highlight` = the part of the name with the green highlighter. |
| `logo` | SVG string | Replaces the default logo (30×30, use `currentColor`). |
| `favicon` | URL/data-URI | Optional. |
| `tabs` | `[{ label, icon, active?, href? }]` | Top tabs. Without `href` and not active → "coming soon" toast. Omit = no tabs. |
| `credit` | `{ label, small?, url, icon? }` | Credit in the top right corner. |
| `strings` | object | Overrides interface texts, merged over the built-in strings (keys such as `whatChanged`, `lessons`, `seeInside`… in `assets/runtime/app.js`, `STRINGS`). |
| `url`, `ogImage` | string | Open Graph tags. |

## modules

```json
{ "id": "scale", "num": "01", "title": "Scaling fundamentals", "color": "green",
  "lessons": ["scaling-an-api", { "id": "cdn", "title": "CDN" }] }
```
- Folder `color`: `sand green violet orange blue teal rose slate olive`.
- `num` is generated (`01`, `02`…) if omitted.
- A listed lesson that does not exist in `lessons` appears with a lock and a **Coming soon** badge. Declare it as `{ "id", "title" }`; a bare id without a lesson produces a warning (probably a typo).

## lesson

```jsonc
{
  "id": "webhook-queue",           // becomes the route #/webhook-queue/1
  "title": "From webhook to worker",
  "summary": "One sentence that promises what the lesson reveals.",
  "minutes": 10,
  "level": "beginner" | "intermediate" | "advanced",   // optional (omit in docs)
  "badge": { "text": "current state · Nov/2026", "icon": "calendar" },  // extra tag in the header (optional)
  "metrics": ["ack", "depth", "dups"],   // HUD chips, in order
  "legend": ["msg", "res", ["poison", "poison message"], "fail"],
  "goals": [{ "text": "Acknowledge fast and enqueue", "step": 1 }],  // step is 0-based
  "defs": { "entities": {}, "links": {} },   // templates for this lesson
  "steps": [ ... ]
}
```

## step

```jsonc
{
  "short": "Enqueue",              // timeline label (≤ 14 chars)
  "chapter": "technique",          // course: setup problem technique solution tradeoff insight case recap
                                   // docs:   overview component flow data integration failure decision risk proposal
  "title": "Reply fast, process later",
  "body": ["paragraph 1 (inline HTML)", "paragraph 2"],  // or a string
  "callout": { "kind": "insight", "text": "…", "title": "optional" }, // insight | tip | warn | next
  "changes": ["+ Queue", "~ Response 6.2 s → 40 ms", "- Direct LLM call"],
  "metrics": { "ack": 40, "depth": 120 },
  "scene": { "entities": {}, "links": {}, "flows": [] },
  // any mode (mainly story):
  "date": "Mar 4, 2025",
  "decision": { "id": "ADR-003", "status": "accepted", "context": "…", "decision": "…", "alternatives": [{ "name": "…", "why": "…" }], "consequences": ["+ …", "- …"] },
  "sources": [{ "kind": "adr", "label": "ADR-003", "url": "…", "note": "…" }]
}
```

HTML allowed in `body`/`callout`: `<b>`, `<em>` (highlighter), `<code>`, `<span class="term">term</span>` (underline + glossary tooltip), `<ul><li>`, `<table>`. A `body` item that starts with a block tag (`<ul>`, `<table>`, `<p>`…) is not wrapped in `<p>`.

`changes`: prefix `+` (added, green), `~` (changed, amber), `-`/`−` (removed, red).

## Inheritance between steps (what keeps the JSON short)

Each step **starts with the previous step's scene and metrics** and applies only what you write:

| You write | Effect |
|---|---|
| `"api": null` | removes the entity (or link) |
| `"api": "api"` | places the `defs` entity with that name |
| `"api": { "use": "api", "cpu": 0.9 }` | template + adjustments |
| `"api": { "cpu": 0.9 }` (no `type`) | **patch**: changes only those fields of the inherited entity |
| `"api": { "type": "block", ... }` | replaces it entirely |
| `"links": { "h": { "fail": 0.3 } }` (no `from`) | patch on the inherited link |
| `"flows": [...]` | replaces all flows (omitted = inherits; `[]` = stops everything) |
| `"metrics": { "dups": 0 }` | only that metric changes; the others stay |
| `"scene": { "reset": true, ... }` | starts from zero (empty scene) |

A `tags` patch replaces the whole list (`"tags": []` clears it). A `cpu: -1` patch hides the meter. `dim` (0–1) on entities and `dim: true` on links fade what is outside the step's focus.

## Entities (summary; details in entities.md)

Every entity has a `type` (default `block`) and a position: `x`, `y` (isometric grid) **or** `at: [col, row]` (screen-aligned grid). `zone`/`crowd` use a rectangle `x0,x1,y0,y1` **or** `at`/`x,y` + `size: [d, w]`. `panel` has no position (it is anchored to a corner).

Shortcuts: `"label": "Web\nServer"` on blocks becomes two lines; `"tags": ["text"]` becomes `[{ "text": "text" }]`.

## Links

```jsonc
"h": {
  "from": "prov", "to": "hook",          // entity ids in the scene
  "pts": ["prov", [1, 6], "hook"],       // optional: waypoints (see layout.md)
  "via": "x" | "y" | "straight",         // without pts: automatic L routing (default "x")
  "label": "POST /webhook", "labelTone": "red", "labelIcon": "lock", "labelAt": 0.5,
  "heads": "end" | "both" | "none",
  "style": "solid" | "dashed" | "off" | "beat" | "cut" | "hot",
  "fail": 0.3                            // probability that a packet fails on arrival
}
```

## Flows (summary; details in flows.md)

```jsonc
{ "route": ["p", "h", "x"], "kind": "msg", "bounce": true, "hold": 1.2, "rate": 1.2, "speed": 1 }
{ "route": ["ul", ["a", "b", "c"], "tq"], "bounce": true, "rate": 4 }      // round-robin on the 2nd leg
{ "routes": [{ "path": ["a"], "weight": 6 }, { "path": ["b"], "kind": "retry" }], "pick": "weights" }
{ "routes": [...], "fanout": true }       // one packet on every route at the same time
{ "route": ["e"], "pattern": ["msg", "msg", "poison"] }  // kind alternates per packet
```

## Metrics

Built-in (labels are translated): `latency p50 p99` (ms), `throughput` (req/s), `errors` (%), `cost` (currency/month), `servers`, `uptime` (%), `util` (%), `hitRate` (%), `queue`.

Custom, in `metricDefs`:
```json
"ack": { "label": "Webhook response", "icon": "timer", "format": "ms", "good": 500, "warn": 3000 }
```
- `format`: `ms` (becomes `s` above 1000), `percent`, `rps`, `money`, `bytes`, `x` (multiplier), `number` (default; with optional `unit`).
- Level: lower-is-better by default (`≤ good` green, `≤ warn` amber, otherwise red). `"higher": true` inverts it. Text values: `"levels": { "yes": "good", "no": "bad" }`.
- A `null` value shows `—`. Strings appear as they are (`"—"`, `"80%"`, `"yes"`).
- Numbers animate (count up/down) when they change and the chip flashes.

## Legend

Built-in items: `req res slow heavy mine write kill msg poison push empty ping retry event fail`. Use `["kind", "label"]` to change the text in one lesson, or `legendDefs` for the whole course. Show only the kinds that appear in the lesson.

## Validator errors and warnings

Errors (block the build): nonexistent `defs` ids, link to an entity missing in the step, route with a nonexistent link, entity without a position, `goals.step` out of range, unknown type, unknown `art` name, an `art` file that is missing, not SVG, unclosed, without `viewBox` or over 240 KB after cleaning.
Warnings: elements removed from an `art` file, `art` over 60 KB, `art` on a non-block or on a block with a `look`, long `short`, long body, long link label, overlapping/touching entities, too many entities/pills, more than one `panel`, lesson too short/long, first step without a problem, last without a recap.
