# Inside: click a box and see how it works

Any `block`, `db`, `device` or `crowd` can have `inside`. On the stage it gets a pulsing **magnifier**, becomes clickable (mouse, touch, Enter) and appears under "See inside" in the step panel. On click, the camera dives into the box and opens the inner view over the central area (fullscreen on mobile). `Esc` closes it; `←`/`→` navigate the inner steps.

Two depths, two kinds of inner view:

| Kind | When to use | How |
|---|---|---|
| **Native** (`steps` / `scene`) | the piece is itself a small system: internal components, layers, internal queues, a worker loop, controller → service → repository | mini-diagram from the engine itself, with its own steps, text, legend and metrics |
| **Figure** (`html` / `svg`) | the piece is a **mechanism**: an algorithm, a data structure, a physical state machine: token bucket, consistent hashing, LSM tree, circuit breaker, B-tree, backoff | a self-contained interactive figure, built with `assets/figure/figure.mjs` (the anatomy kit, embedded) |

## Declaration

Define it once in `course.insides` and reference it by key (recommended), or write the object directly on the entity:

```jsonc
"insides": {
  "rate-limit": {
    "title": "Rate limit: token bucket",
    "summary": "Each client has a bucket with 10 tokens… (shown as a caption below the figure)",
    "html": "figures/token-bucket.html",          // path relative to the course file; embedded in the build
    "htmlDark": "figures/token-bucket.dark.html"  // optional
  },
  "worker-loop": {
    "title": "The billing worker loop",
    "legend": ["msg", "res", "write", "retry"],
    "metrics": [],                                 // optional, shown as mini-chips
    "defs": { "entities": { … }, "links": { … } }, // same features as a lesson
    "steps": [ { "short": "Job", "chapter": "component", "title": "…", "body": ["…"], "scene": { … } } ]
  }
},
"lessons": [{ … "defs": { "entities": {
  "gw":     { "type": "block", …, "inside": "rate-limit" },
  "worker": { "type": "block", …, "inside": "worker-loop" }
}}}]
```

- `scene` alone (without `steps`) = a single-step inner view.
- Inner steps follow the same rules (inheritance, `defs`, `dim`, flows, chapters). Keep **3–6 steps**; it is a zoom, not a new lesson.
- A native inner view can have entities with `inside` again (up to 2 levels); the title shows the trail ("Worker / Handler / inside").
- `inside` is inherited between steps like any field; `"inside": null` in a patch removes it.

## Figures: the mechanism as an object

A figure explains the mechanism by **building it as a real object that works** (the idea comes from the [anatomy](https://github.com/wheresryan22/anatomy) skill, MIT, whose kit is embedded in this skill). The token bucket becomes a tube of tokens with a dispenser and a turnstile; a circuit breaker, a breaker switch with a lever; an LSM tree, shelves that compact. Rules and recipes: `references/figure-craft.md`.

Workflow (nothing to install besides this skill):

1. Copy `examples/figures/token-bucket.build.mjs` to `figures/<name>.build.mjs` next to the course and change the import to `SKILL_DIR/assets/figure/figure.mjs`.
2. Write the **true model** (rates, capacities, thresholds) and invent the object whose movement is the model. Make the part list (40–80) before the geometry.
3. Draw the static art with the kit (`kit.slabOf`, `kit.cylinder`, `kit.topTicks`…) and the painters (`paint.solid`, `paint.glass`, `paint.beam`, `paint.screw`…), back to front; leave `<g id="…"></g>` for the live parts.
4. Write the `live` code (runs on the page with the kit and painters in scope, plus `P`, `put(id, svg)`, `readout(text)`, `loop(fn)`, `reduced`, `onTheme(fn)` and `$`). A pure model, a `draw()` that calls `put`, and `loop((dt) => { …; draw(); })`.
5. `node figures/<name>.build.mjs` generates `figures/<name>.html`; reference it in `inside.html`. The course build embeds the file.
6. Check: `snapshot.mjs … --insides` photographs each open inner view; read the PNGs in both themes.

What the figure page already does: a compact card that fits in the dialog (Fig n, title, hint, live readout, controls, legend), stage palette, **theme following the host without reloading** (lowercase hex follows the theme, UPPERCASE stays fixed, the same rule as the stage), pause when offscreen, a still pose with `prefers-reduced-motion`.

Host ↔ figure contract (holds for any embedded HTML, including figures made with anatomy installed separately):
- the figure runs in an `iframe` with `sandbox="allow-scripts"` (no access to the page);
- the host injects a bridge that sets `data-theme="light|dark"` on `<html>` (and on `<body class="iso">` of anatomy pages) and updates it through `postMessage({ isx: 'theme', dark })` when the theme changes; `htmlDark`, if present, still swaps the whole document;
- `Esc` inside the figure closes the inner view;
- `height` (px) fixes the frame height; without it the figure fills the available space;
- `#/lesson/step/<box-id>` opens the inner view directly (shareable link).

`svg` works the same for static figures (`"svg": "figures/lsm.svg"`); it also runs isolated in an iframe, centered and scaled to fit.

## Best practices

- **Docs and story: every main box opens.** Viewers click everything; a box that does not respond looks broken. The validator warns about components without `inside` in these modes, and clicking a box without an inner view shows a notice instead of doing nothing.
- **Course:** give `inside` to the pieces whose mechanism is the subject (load balancer, cache, webhook…), not to all of them.
- 2–4 steps per inner view are enough; reuse the same `insides` key when the same piece appears in several places (the tour and the story of the same system can share all of them).
- The first step of the inner view should connect with the outside one: the same names (the "Queue" inside is the same as in the main diagram).
- In docs mode, the inner view is where implementation detail lives (function names, tables, keys); the main diagram stays at service level.
- In story mode, an inner view can show the mechanism the decision introduced (e.g. the token bucket that came in with the rate limit ADR).
