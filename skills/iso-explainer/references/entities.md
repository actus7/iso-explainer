# Entities

Coordinates are in isometric grid units (see `layout.md`). All numeric fields are interpolated in transitions: changing `cpu`, `h`, `s`, `count`, `n`, `x`, `y`, `dead`, `heat` between steps produces animation.

Common fields: `inside` (key of `course.insides` or an object: makes the box clickable with an internal view, see `inside.md`), `opacity` (0–1), `lift` (px upward; enters with a high `lift` and drops), `dim` (0–1, fades to take it out of focus, animated), `tags` (pills: `{ text, tone, icon }`).
Pill tones (`tone`): `paper` (default) `red` `green` `amber` `violet` `blue` `gray`.

## block: service, component, stage

An **object** that plays the component's role (barrier, belt, rack, press…) on a plinth in the entity's color, with the name on a plaque below. With `"look": "box"` or a glyph without a look, you get the classic isometric box (gradient, bevel, name on top). Catalog: `references/looks.md`.

| Field | Default | Notes |
|---|---|---|
| `x`, `y` | — | center |
| `s` | 4 | side of the square (use `d` × `w` for a rectangle: `d` along x, `w` along y) |
| `h` | 46 | height in px (34–60) |
| `color` | `blue` | `blue orange green yellow purple teal rose gray slab` |
| `glyph` | `server` | `server`, `balancer` (own drawings) or **any Lucide icon** from the subset (`icons.js`): `database zap webhook bot brain inbox archive message-circle shield lock key-round cloud globe cpu git-branch package rocket workflow terminal code smartphone mail bell credit-card wallet shopping-cart search funnel scale timer activity gauge …` or `""` for none |
| `label` | `[]` | 1–2 lines (`["Web","Server"]` or `"Web\nServer"`) |
| `sub` | `""` | smaller line below (`"16 vCPU"`, `"≈ 6 s"`) |
| `cpu` | -1 | 0–1 shows the meter (green < 60%, amber < 85%, red); -1 hides it |
| `meterIcon` | `cpu` | meter icon (`hard-drive`, `memory-stick`, `gauge`…) |
| `heat` | 0 | 0–1 pulsing red glow (overload) |
| `dead` | 0 | 1 = grayed out with a red X (down) |
| `dim` | 0 | 1 = faded (out of focus) |
| `pills` | `above` | `below` puts the meter/tags underneath (good for blocks at the top of the scene) |
| `radius` | 9 | corner rounding |
| `look` | from `glyph` | `gateway queue server balancer worker database cache external dlq scheduler llm webhook storage search auth monitor stream config controller service repository validator middleware adapter`, a course look (`"looks"`) or `box` (classic cube) |
| `items` | 3 | trays on the `queue` / letters in the `dlq` (0–6) |
| `art` | — | name of a course `art` (SVG logo, see `looks.md`, "Course art"): painted on the front face, name on a plaque below; blocks without a `look` only |

Color conventions: blue = services/apps; orange = edge/entry (balancer, gateway); yellow = cache/queue/broker; purple = workers/data; green = success/healthy/auxiliary storage; rose = external/third party/alert (DLQ); gray = slow external dependency (LLM, third-party API); teal = replica/secondary.

## device: who uses it

`form`: `laptop` (default) or `phone`. `w`, `d` (6×6) base size. `label` becomes a pill with a `user` icon (change it with `labelIcon`). `tags` are stacked above the screen (e.g. typed URL, "page ready · 155 ms").

## db: database, storage

By default the `database` look (stack of platters with an arm and a glass gauge; `"look": "box"` goes back to the cylinder). `r` (1.7) radius in units, `h` (38) height in px, `color` (`purple`), `glyph` (`database`; e.g. `key-round`, `hard-drive`, `archive`), `label` (pill on the right), `cpu` here is the **fill level** (disk use/load), `heat`, `dead`, `tags`.

## crowd: users, clients, traffic

A slab with little colored people. Rectangle `x0,x1,y0,y1` (or `at`/`x,y` + `size:[d,w]`). `count` = how many people (animatable: 5 → 18 shows growth). Capacity: 9×9 units ≈ 25 people; 7×7 ≈ 9. `label` (pill with a `users` icon).

## queue: visual queue

Balls lined up. `x`, `y` = head of the queue (required: the automatic layout does not position `queue`); `n` = quantity (fractional animates the entry); `dir` direction on the grid (`[0,-1]` = along −y); `gap` spacing; `color`. Use it together with a "Queue"/broker `block` to show the backlog growing and draining.

## zone: boundary, region, layer

Dashed rectangle on the floor with an uppercase label running along the edge. `x0,x1,y0,y1` or `x,y` + `size`. `tone` changes the fill. Use it for VPC, region, "API layer", cluster, environment. Links can leave from/arrive at a zone (clipped at the edge), great for "the whole layer talks to the database" with a single link.

## ghost: planned, removed, hypothetical

Dashed wireframe. `x`, `y`, `s` (6), `h` (90), `label` (gray pill). Use it for "a second datacenter would go here", "the server that no longer exists".

## panel: information card

Has no position: it is anchored to the stage corner that covers nothing (the engine picks `tr`, `br`, `tl` or `bl` and lowers the zoom if needed; force one with `corner`). On narrow screens it moves inside the text panel. **One per scene.**

```json
{ "type": "panel", "title": "Where the time went", "icon": "timer",
  "lines": ["DNS            20 ms", "**handshake**  60 ms", "= total       155 ms", "! 130 ms waiting on network", "# subtle comment"],
  "bars": [{ "label": "2 vCPU", "value": 0.1, "note": "$120", "tone": "green" },
           { "label": "queue", "from": 0.2, "to": 0.7, "note": "50%", "tone": "amber" }],
  "w": 260 }
```
Lines: `= ` green band, `! ` red band, `# ` gray comment, `**bold**`. Align columns with spaces (the font is monospaced). `bars.tone`: `green amber red gray violet blue`. Content changes between steps animate (the card resizes and crossfades).

## Available icons

`assets/runtime/icons.js` has ~230 Lucide icons (ISC). To list them: `node -e "import('SKILL_DIR/assets/runtime/icons.js').then(m=>console.log(Object.keys(m.ICONS).join(' ')))"`. An unknown name falls back to `box`. To add icons, copy the nodes from `lucide-static/icon-nodes.json` into `icons.js`.
